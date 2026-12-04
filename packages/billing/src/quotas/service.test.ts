import { beforeEach, describe, expect, test } from 'bun:test';
import { BillingError, type BillingResult } from '../errors';
import type { TierQuotas } from '../tiers/schemas';
import { type Entitlement, UNLIMITED } from '../tiers/service';
import { type QuotaRepository, type QuotaService, quotaOf, quotaService, withinQuota } from './service';

const OWNER = '0b6f7c1e-2d3f-4a5b-8c6d-7e8f9a0b1c2d';
const MEMBER = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const STRANGER = '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a';
const WORKSPACE = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const EDITOR_MEMBER = '3e4f5a6b-7c8d-4e9f-8a0b-1c2d3e4f5a6b';
const VIEWER_MEMBER = '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c';
const NOW = new Date('2026-12-03T12:00:00.000Z');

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
		owner: OWNER as string | undefined,
		ownedWorkspaces: 0,
		pendingEditorInvitations: 0,
		storage: 0,
		templates: 0,
	};
	const repository: QuotaRepository = {
		countApiKeys: () => Promise.resolve(state.apiKeys),
		countEditors: () => Promise.resolve(state.editors.size + state.pendingEditorInvitations),
		countOwnedWorkspaces: () => Promise.resolve(state.ownedWorkspaces),
		countTemplates: () => Promise.resolve(state.templates),
		findWorkspaceOwner: () => Promise.resolve(state.owner),
		isEditor: (_workspaceId, memberId) => Promise.resolve(state.editors.has(memberId)),
		isMember: (_workspaceId, userId) => Promise.resolve(state.members.has(userId)),
		storageBytes: () => Promise.resolve(state.storage),
	};
	return { repository, state };
}

let store: ReturnType<typeof fakeRepository>;
let entitlements: Map<string, Entitlement>;
let service: QuotaService;

beforeEach(() => {
	store = fakeRepository();
	entitlements = new Map([[OWNER, pro()]]);
	service = quotaService({
		entitlement: userId => Promise.resolve({ data: entitlements.get(userId) ?? { limited: true, tier: null }, ok: true }),
		now: () => NOW,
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

describe('failures', () => {
	test('a database failure is a database_error, never a pass', async () => {
		const failing = quotaService({
			entitlement: () => Promise.resolve({ error: new BillingError('database_error', 'down'), ok: false }),
			now: () => NOW,
			repository: store.repository,
		});
		expect(code(await failing.checkWorkspace(OWNER))).toBe('database_error');
		const broken = quotaService({
			entitlement: () => Promise.resolve({ data: pro(), ok: true }),
			now: () => NOW,
			repository: { ...store.repository, countTemplates: () => Promise.reject(new Error('down')) },
		});
		expect(code(await broken.checkTemplate(WORKSPACE, { userId: OWNER }))).toBe('database_error');
	});
});
