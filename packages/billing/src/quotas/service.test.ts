import { beforeEach, describe, expect, test } from 'bun:test';
import { BillingError, type BillingResult } from '../errors';
import type { TierQuotas } from '../tiers/schemas';
import { type Entitlement, UNLIMITED } from '../tiers/service';
import { monthOf, type QuotaRepository, type QuotaService, quotaOf, quotaService, withinQuota } from './service';

const OWNER = '0b6f7c1e-2d3f-4a5b-8c6d-7e8f9a0b1c2d';
const MEMBER = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const STRANGER = '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a';
const WORKSPACE = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d';
const EDITOR_MEMBER = '3e4f5a6b-7c8d-4e9f-8a0b-1c2d3e4f5a6b';
const VIEWER_MEMBER = '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c';
let now = new Date('2026-12-03T12:00:00.000Z');

const PRO: TierQuotas = {
	apiKeysPerWorkspace: 10,
	auditRetentionDays: 90,
	editorsPerWorkspace: 5,
	rateLimitPerMinute: 600,
	rendersPerMonth: 50_000,
	storageBytes: 2_000,
	templatesPerWorkspace: 100,
	workspaces: 3,
};

const pro = (quotas: Partial<TierQuotas> = {}): Entitlement => ({ limited: true, tier: { id: 'tier-pro', key: 'pro', name: 'Pro', quotas: { ...PRO, ...quotas } } });

/** Counts and memberships the tests set, read like the PostgreSQL repository. */
function fakeRepository() {
	const state = {
		apiKeys: 0,
		editors: new Set<string>([EDITOR_MEMBER]),
		members: new Set<string>([OWNER, MEMBER]),
		owned: [{ id: WORKSPACE, name: 'Acme' }],
		shared: [{ id: OTHER_WORKSPACE, name: 'Client', ownerName: 'Ana' }],
		owner: OWNER as string | undefined,
		ownedWorkspaces: 0,
		pendingEditorInvitations: 0,
		/** Renders per `userId month`. */
		renders: new Map<string, number>(),
		storage: 0,
		templates: 0,
	};
	const repository: QuotaRepository = {
		countApiKeys: () => Promise.resolve(state.apiKeys),
		countEditors: () => Promise.resolve(state.editors.size + state.pendingEditorInvitations),
		countOwnedWorkspaces: () => Promise.resolve(state.ownedWorkspaces),
		countRenders: (userId, month) => Promise.resolve(state.renders.get(`${userId} ${month}`) ?? 0),
		countTemplates: () => Promise.resolve(state.templates),
		findMemberUser: (_workspaceId, memberId) => Promise.resolve(memberId === EDITOR_MEMBER ? MEMBER : undefined),
		findWorkspaceOwner: () => Promise.resolve(state.owner),
		listOwnedWorkspaces: () => Promise.resolve(state.owned),
		listSharedWorkspaces: () => Promise.resolve(state.shared),
		isEditor: (_workspaceId, memberId) => Promise.resolve(state.editors.has(memberId)),
		isMember: (_workspaceId, userId) => Promise.resolve(state.members.has(userId)),
		releaseRender: (userId, month) => {
			const key = `${userId} ${month}`;
			state.renders.set(key, Math.max((state.renders.get(key) ?? 0) - 1, 0));
			return Promise.resolve();
		},
		reserveRender: (userId, month, limit) => {
			const key = `${userId} ${month}`;
			const used = state.renders.get(key) ?? 0;
			if (limit !== null && used >= limit) return Promise.resolve(false);
			state.renders.set(key, used + 1);
			return Promise.resolve(true);
		},
		storageBytes: () => Promise.resolve(state.storage),
	};
	return { repository, state };
}

let store: ReturnType<typeof fakeRepository>;
let entitlements: Map<string, Entitlement>;
let service: QuotaService;

beforeEach(() => {
	now = new Date('2026-12-03T12:00:00.000Z');
	store = fakeRepository();
	entitlements = new Map([[OWNER, pro()]]);
	service = quotaService({
		entitlement: userId => Promise.resolve({ data: entitlements.get(userId) ?? { limited: true, tier: null }, ok: true }),
		now: () => now,
		repository: store.repository,
	});
});

const code = <T>(result: BillingResult<T>) => (result.ok ? 'ok' : result.error.code);

describe('quotaOf and withinQuota', () => {
	test('reads the tier quota, 0 without a plan and unlimited without billing', () => {
		expect(quotaOf(pro(), 'workspaces')).toBe(3);
		expect(quotaOf({ limited: true, tier: null }, 'workspaces')).toBe(0);
		expect(quotaOf(UNLIMITED, 'workspaces')).toBeNull();
		expect(quotaOf(pro({ templatesPerWorkspace: null }), 'templatesPerWorkspace')).toBeNull();
	});

	test('compares usage plus what is added with the quota', () => {
		expect(withinQuota(2, 1, 3)).toBe(true);
		expect(withinQuota(3, 1, 3)).toBe(false);
		expect(withinQuota(1_000_000, 1, null)).toBe(true);
	});
});

describe('checkWorkspace', () => {
	test('allows workspaces up to the plan of the user creating them', async () => {
		store.state.ownedWorkspaces = 2;
		expect(code(await service.checkWorkspace(OWNER))).toBe('ok');
		store.state.ownedWorkspaces = 3;
		const result = await service.checkWorkspace(OWNER);
		expect(code(result)).toBe('quota_exceeded');
		expect(result.error?.message).toBe('The plan allows 3 workspaces.');
	});

	test('a user without a plan cannot create any', async () => {
		expect(code(await service.checkWorkspace(STRANGER))).toBe('quota_exceeded');
	});

	test('an unlimited user never counts', async () => {
		entitlements.set(OWNER, UNLIMITED);
		store.state.ownedWorkspaces = 999;
		expect(code(await service.checkWorkspace(OWNER))).toBe('ok');
	});
});

describe('checkTemplate', () => {
	test('uses the plan of the workspace owner, also for other members', async () => {
		store.state.templates = 99;
		expect(code(await service.checkTemplate(WORKSPACE, { userId: MEMBER }))).toBe('ok');
		store.state.templates = 100;
		expect(code(await service.checkTemplate(WORKSPACE, { userId: MEMBER }))).toBe('quota_exceeded');
	});

	test('an unlimited quota allows any number', async () => {
		entitlements.set(OWNER, pro({ templatesPerWorkspace: null }));
		store.state.templates = 10_000;
		expect(code(await service.checkTemplate(WORKSPACE, { userId: OWNER }))).toBe('ok');
	});

	test('a workspace whose owner has no plan allows none', async () => {
		entitlements.delete(OWNER);
		expect(code(await service.checkTemplate(WORKSPACE, { userId: OWNER }))).toBe('quota_exceeded');
	});

	test('passes for non-members and malformed ids, so nothing leaks', async () => {
		store.state.templates = 100;
		expect(code(await service.checkTemplate(WORKSPACE, { userId: STRANGER }))).toBe('ok');
		expect(code(await service.checkTemplate('not-a-uuid', { userId: OWNER }))).toBe('ok');
	});

	test('applies without a user when the caller was authorized for the workspace (API key)', async () => {
		store.state.templates = 100;
		expect(code(await service.checkTemplate(WORKSPACE, {}))).toBe('quota_exceeded');
	});
});

describe('checkEditor', () => {
	test('counts editing members and pending editing invitations', async () => {
		store.state.pendingEditorInvitations = 3;
		expect(code(await service.checkEditor(WORKSPACE, { userId: OWNER }))).toBe('ok');
		store.state.pendingEditorInvitations = 4;
		expect(code(await service.checkEditor(WORKSPACE, { userId: OWNER }))).toBe('quota_exceeded');
	});

	test('a member who is already an editor can change to another editing role', async () => {
		store.state.pendingEditorInvitations = 4;
		expect(code(await service.checkEditor(WORKSPACE, { memberId: EDITOR_MEMBER, userId: OWNER }))).toBe('ok');
		expect(code(await service.checkEditor(WORKSPACE, { memberId: VIEWER_MEMBER, userId: OWNER }))).toBe('quota_exceeded');
	});
});

describe('checkTransfer', () => {
	test("checks the workspaces quota of the new owner's plan", async () => {
		entitlements.set(MEMBER, pro({ workspaces: 2 }));
		store.state.ownedWorkspaces = 1;
		expect(code(await service.checkTransfer(WORKSPACE, { memberId: EDITOR_MEMBER, userId: OWNER }))).toBe('ok');
		store.state.ownedWorkspaces = 2;
		const result = await service.checkTransfer(WORKSPACE, { memberId: EDITOR_MEMBER, userId: OWNER });
		expect(code(result)).toBe('quota_exceeded');
		expect(result.error?.message).toBe('The plan allows 2 workspaces.');
	});

	test('refuses a new owner without a plan', async () => {
		expect(code(await service.checkTransfer(WORKSPACE, { memberId: EDITOR_MEMBER, userId: OWNER }))).toBe('quota_exceeded');
	});

	test('leaves unknown members, malformed ids and non-members to the package', async () => {
		expect(code(await service.checkTransfer(WORKSPACE, { memberId: VIEWER_MEMBER, userId: OWNER }))).toBe('ok');
		expect(code(await service.checkTransfer(WORKSPACE, { memberId: 'not-a-uuid', userId: OWNER }))).toBe('ok');
		expect(code(await service.checkTransfer(WORKSPACE, { memberId: EDITOR_MEMBER, userId: STRANGER }))).toBe('ok');
	});
});

describe('checkApiKey', () => {
	test('allows keys up to the plan of the workspace owner', async () => {
		store.state.apiKeys = 9;
		expect(code(await service.checkApiKey(WORKSPACE, { userId: OWNER }))).toBe('ok');
		store.state.apiKeys = 10;
		expect(code(await service.checkApiKey(WORKSPACE, { userId: OWNER }))).toBe('quota_exceeded');
	});
});

describe('checkStorage', () => {
	test('adds the new image to the storage of the owner', async () => {
		store.state.storage = 1_500;
		expect(code(await service.checkStorage(WORKSPACE, 500, { userId: MEMBER }))).toBe('ok');
		expect(code(await service.checkStorage(WORKSPACE, 501, { userId: MEMBER }))).toBe('quota_exceeded');
	});

	test('a workspace without an owner stores nothing', async () => {
		store.state.owner = undefined;
		expect(code(await service.checkStorage(WORKSPACE, 1, {}))).toBe('quota_exceeded');
	});
});

describe('rateLimitCap', () => {
	test('is the plan maximum of the workspace owner, or unlimited', async () => {
		expect((await service.rateLimitCap(WORKSPACE, { userId: OWNER })).data).toBe(600);
		entitlements.set(OWNER, UNLIMITED);
		expect((await service.rateLimitCap(WORKSPACE, { userId: OWNER })).data).toBeNull();
	});
});

describe('auditRetention', () => {
	test('is now minus the retention days of the owner plan', async () => {
		expect((await service.auditRetention(WORKSPACE, { userId: MEMBER })).data).toEqual({ days: 90, since: new Date('2026-09-04T12:00:00.000Z') });
		entitlements.set(OWNER, pro({ auditRetentionDays: 365 }));
		expect((await service.auditRetention(WORKSPACE, {})).data).toEqual({ days: 365, since: new Date('2025-12-03T12:00:00.000Z') });
	});

	test('shows every event for unlimited plans', async () => {
		entitlements.set(OWNER, pro({ auditRetentionDays: null }));
		expect((await service.auditRetention(WORKSPACE, { userId: OWNER })).data).toBeNull();
		entitlements.set(OWNER, UNLIMITED);
		expect((await service.auditRetention(WORKSPACE, { userId: OWNER })).data).toBeNull();
	});

	test('hides every event without a plan or an owner', async () => {
		entitlements.delete(OWNER);
		expect((await service.auditRetention(WORKSPACE, { userId: OWNER })).data).toEqual({ days: 0, since: now });
		store.state.owner = undefined;
		expect((await service.auditRetention(WORKSPACE, {})).data).toEqual({ days: 0, since: now });
	});

	test('does not apply to non-members or malformed ids', async () => {
		expect((await service.auditRetention(WORKSPACE, { userId: STRANGER })).data).toBeNull();
		expect((await service.auditRetention('not-a-uuid', { userId: OWNER })).data).toBeNull();
	});
});

describe('reserveRender', () => {
	const rendersOf = (month: string) => store.state.renders.get(`${OWNER} ${month}`) ?? 0;

	test('counts each render for the workspace owner and the current month', async () => {
		expect(code(await service.reserveRender(WORKSPACE))).toBe('ok');
		expect(code(await service.reserveRender(WORKSPACE))).toBe('ok');
		expect(rendersOf('2026-12-01')).toBe(2);
	});

	test('answers quota_exceeded once the month is used up, without counting', async () => {
		entitlements.set(OWNER, pro({ rendersPerMonth: 2 }));
		await service.reserveRender(WORKSPACE);
		await service.reserveRender(WORKSPACE);
		const result = await service.reserveRender(WORKSPACE);
		expect(code(result)).toBe('quota_exceeded');
		expect(result.error?.message).toBe('The plan allows 2 renders per month.');
		expect(rendersOf('2026-12-01')).toBe(2);
	});

	test('starts again each calendar month (UTC)', async () => {
		entitlements.set(OWNER, pro({ rendersPerMonth: 1 }));
		now = new Date('2026-12-31T23:59:59.999Z');
		expect(code(await service.reserveRender(WORKSPACE))).toBe('ok');
		expect(code(await service.reserveRender(WORKSPACE))).toBe('quota_exceeded');
		now = new Date('2027-01-01T00:00:00.000Z');
		expect(code(await service.reserveRender(WORKSPACE))).toBe('ok');
		expect(rendersOf('2026-12-01')).toBe(1);
		expect(rendersOf('2027-01-01')).toBe(1);
	});

	test('gives the render back when released', async () => {
		entitlements.set(OWNER, pro({ rendersPerMonth: 1 }));
		const reserved = await service.reserveRender(WORKSPACE);
		expect(code(await (reserved.ok ? reserved.data.release() : Promise.resolve(reserved)))).toBe('ok');
		expect(rendersOf('2026-12-01')).toBe(0);
		expect(code(await service.reserveRender(WORKSPACE))).toBe('ok');
	});

	test('counts without a limit for unlimited plans', async () => {
		entitlements.set(OWNER, pro({ rendersPerMonth: null }));
		store.state.renders.set(`${OWNER} 2026-12-01`, 1_000_000);
		expect(code(await service.reserveRender(WORKSPACE))).toBe('ok');
		expect(rendersOf('2026-12-01')).toBe(1_000_001);
	});

	test('answers quota_exceeded without a plan or an owner', async () => {
		entitlements.delete(OWNER);
		expect(code(await service.reserveRender(WORKSPACE))).toBe('quota_exceeded');
		store.state.owner = undefined;
		expect(code(await service.reserveRender(WORKSPACE))).toBe('quota_exceeded');
		expect(store.state.renders.size).toBe(0);
	});

	test('does not count a malformed workspace id', async () => {
		expect(code(await service.reserveRender('not-a-uuid'))).toBe('ok');
		expect(store.state.renders.size).toBe(0);
	});
});

describe('usage', () => {
	test('compares every count with the quotas of the plan', async () => {
		store.state.apiKeys = 4;
		store.state.pendingEditorInvitations = 1;
		store.state.storage = 1_200;
		store.state.templates = 30;
		store.state.renders.set(`${OWNER} 2026-12-01`, 1_234);
		store.state.renders.set(`${OWNER} 2026-11-01`, 9_999);
		expect((await service.usage(OWNER)).data).toEqual({
			ownedWorkspaces: [{ apiKeys: { limit: 10, used: 4 }, editors: { limit: 5, used: 2 }, id: WORKSPACE, name: 'Acme', templates: { limit: 100, used: 30 } }],
			renders: { limit: 50_000, used: 1_234 },
			sharedWorkspaces: [{ id: OTHER_WORKSPACE, name: 'Client', ownerName: 'Ana' }],
			storageBytes: { limit: 2_000, used: 1_200 },
			workspaces: { limit: 3, used: 1 },
		});
	});

	test('shows unlimited quotas without a limit', async () => {
		entitlements.set(OWNER, pro({ apiKeysPerWorkspace: null, rendersPerMonth: null }));
		const usage = (await service.usage(OWNER)).data;
		expect(usage?.renders.limit).toBeNull();
		expect(usage?.ownedWorkspaces[0]?.apiKeys.limit).toBeNull();
		entitlements.set(OWNER, UNLIMITED);
		expect((await service.usage(OWNER)).data?.workspaces.limit).toBeNull();
	});

	test('measures the workspaces the user owns against their own plan only', async () => {
		entitlements.set(OWNER, pro({ templatesPerWorkspace: 7 }));
		entitlements.set(MEMBER, pro({ templatesPerWorkspace: 500 }));
		const usage = (await service.usage(OWNER)).data;
		expect(usage?.ownedWorkspaces[0]?.templates.limit).toBe(7);
		expect(usage?.workspaces.used).toBe(1);
	});

	test('lists the workspaces of others without counting them', async () => {
		store.state.owned = [];
		const usage = (await service.usage(OWNER)).data;
		expect(usage?.workspaces.used).toBe(0);
		expect(usage?.ownedWorkspaces).toEqual([]);
		expect(usage?.sharedWorkspaces).toEqual([{ id: OTHER_WORKSPACE, name: 'Client', ownerName: 'Ana' }]);
	});

	test('without a plan every limit of the user is 0', async () => {
		entitlements.delete(OWNER);
		const usage = (await service.usage(OWNER)).data;
		expect(usage?.workspaces.limit).toBe(0);
		expect(usage?.ownedWorkspaces[0]?.templates.limit).toBe(0);
	});

	test('fails when a count cannot be read', async () => {
		const broken = quotaService({
			entitlement: () => Promise.resolve({ data: pro(), ok: true }),
			now: () => now,
			repository: { ...store.repository, countEditors: () => Promise.reject(new Error('down')) },
		});
		expect(code(await broken.usage(OWNER))).toBe('database_error');
	});
});

describe('monthOf', () => {
	test('is the first day of the UTC month', () => {
		expect(monthOf(new Date('2026-02-28T23:30:00.000-05:00'))).toBe('2026-03-01');
		expect(monthOf(new Date('2026-12-31T23:59:59.999Z'))).toBe('2026-12-01');
	});
});

describe('failures', () => {
	test('a database failure is a database_error, never a pass', async () => {
		const failing = quotaService({
			entitlement: () => Promise.resolve({ error: new BillingError('database_error', 'down'), ok: false }),
			now: () => now,
			repository: store.repository,
		});
		expect(code(await failing.checkWorkspace(OWNER))).toBe('database_error');
		const broken = quotaService({
			entitlement: () => Promise.resolve({ data: pro(), ok: true }),
			now: () => now,
			repository: { ...store.repository, countTemplates: () => Promise.reject(new Error('down')) },
		});
		expect(code(await broken.checkTemplate(WORKSPACE, { userId: OWNER }))).toBe('database_error');
	});
});
