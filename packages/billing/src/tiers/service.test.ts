import { beforeEach, describe, expect, test } from 'bun:test';
import type { BillingPlanRow } from '../manage/schemas';
import type { BillingTierRow, TierValues } from './schemas';
import { type AccessSubscription, accessFor, entitlementFor, entitlingSubscription, grantsAccess, type TierRepository, type TierService, tierService, UNLIMITED } from './service';

const USER = '0b6f7c1e-2d3f-4a5b-8c6d-7e8f9a0b1c2d';
const NOW = new Date('2026-12-03T12:00:00.000Z');
const LATER = new Date('2027-01-03T12:00:00.000Z');
const EARLIER = new Date('2026-11-03T12:00:00.000Z');

function tierRow(key: string, overrides: Partial<BillingTierRow> = {}): BillingTierRow {
	return {
		active: true,
		auditRetentionDays: 90,
		createdAt: NOW,
		id: `tier-${key}`,
		key,
		maxApiKeysPerWorkspace: 10,
		maxEditorsPerWorkspace: 5,
		maxRateLimitPerMinute: 600,
		maxRendersPerMonth: 50_000,
		maxStorageBytes: 2_147_483_648,
		maxTemplatesPerWorkspace: 100,
		maxWorkspaces: 3,
		name: key,
		position: 0,
		updatedAt: NOW,
		...overrides,
	};
}

function planRow(id: string, overrides: Partial<BillingPlanRow> = {}): BillingPlanRow {
	return {
		active: true,
		amount: 35,
		createdAt: NOW,
		currency: 'PEN',
		description: '',
		frequency: 1,
		frequencyType: 'months',
		id,
		mercadopagoPlanId: `mp-${id}`,
		name: id,
		position: 0,
		tierId: 'tier-pro',
		updatedAt: NOW,
		...overrides,
	};
}

const access = (status: AccessSubscription['status'], paidUntil: Date | null, tier: BillingTierRow | null = tierRow('pro')): AccessSubscription => ({ paidUntil, status, tier });

/** An in-memory repository with the same filters as the PostgreSQL one. */
function memoryRepository() {
	const tiers = new Map<string, BillingTierRow>();
	const plans: BillingPlanRow[] = [];
	let subscriptions: AccessSubscription[] = [];
	let covering: AccessSubscription[] = [];
	const repository: TierRepository = {
		listCoveringSubscriptions: () => Promise.resolve([...subscriptions, ...covering].filter(row => row.status === 'authorized' || row.status === 'cancelled')),
		listAccessSubscriptions: () => Promise.resolve(subscriptions.filter(row => row.status === 'authorized' || row.status === 'cancelled')),
		listActivePlans: () => Promise.resolve(plans.filter(row => row.active).sort((a, b) => a.position - b.position)),
		listActiveTiers: () => Promise.resolve([...tiers.values()].filter(row => row.active).sort((a, b) => a.position - b.position)),
		upsertTier: (values: TierValues) => {
			const existing = tiers.get(values.key);
			const row: BillingTierRow = { ...values, createdAt: existing?.createdAt ?? NOW, id: existing?.id ?? `tier-${values.key}`, updatedAt: NOW };
			tiers.set(values.key, row);
			return Promise.resolve(row);
		},
	};
	return {
		plans,
		repository,
		setCovering: (rows: AccessSubscription[]) => {
			covering = rows;
		},
		setSubscriptions: (rows: AccessSubscription[]) => {
			subscriptions = rows;
		},
		tiers,
	};
}

let store: ReturnType<typeof memoryRepository>;
let service: TierService;

beforeEach(() => {
	store = memoryRepository();
	service = tierService({ now: () => NOW, repository: store.repository });
});

describe('entitlingSubscription', () => {
	test('an authorized subscription entitles, whatever its paid period', () => {
		const authorized = access('authorized', null);
		expect(entitlingSubscription([authorized], NOW)).toBe(authorized);
	});

	test('a cancelled subscription entitles until its paid period ends', () => {
		const cancelled = access('cancelled', LATER);
		expect(entitlingSubscription([cancelled], NOW)).toBe(cancelled);
		expect(entitlingSubscription([cancelled], LATER)).toBeUndefined();
		expect(entitlingSubscription([access('cancelled', EARLIER)], NOW)).toBeUndefined();
		expect(entitlingSubscription([access('cancelled', null)], NOW)).toBeUndefined();
	});

	test('pending and paused subscriptions entitle nothing', () => {
		expect(entitlingSubscription([access('pending', LATER), access('paused', LATER)], NOW)).toBeUndefined();
	});

	test('an authorized subscription wins over a cancelled one', () => {
		const authorized = access('authorized', LATER, tierRow('agency'));
		expect(entitlingSubscription([access('cancelled', LATER), authorized], NOW)).toBe(authorized);
	});
});

describe('grantsAccess', () => {
	test('an entitling subscription with a tier grants access', () => {
		expect(grantsAccess([access('authorized', null)], NOW)).toBe(true);
		expect(grantsAccess([access('cancelled', LATER)], NOW)).toBe(true);
	});

	test('ended, pending, paused or tierless subscriptions do not', () => {
		expect(grantsAccess([], NOW)).toBe(false);
		expect(grantsAccess([access('cancelled', EARLIER), access('pending', LATER), access('paused', LATER), access('authorized', LATER, null)], NOW)).toBe(false);
	});

	test('any granting subscription is enough, even after a tierless one', () => {
		expect(grantsAccess([access('authorized', LATER, null), access('cancelled', LATER)], NOW)).toBe(true);
	});
});

describe('hasAccess', () => {
	test('a user with their own plan has access', async () => {
		store.setSubscriptions([access('authorized', LATER)]);
		expect((await service.hasAccess(USER)).data).toBe(true);
	});

	test('an invited member is covered by the plan of the workspace owner', async () => {
		store.setCovering([access('cancelled', LATER)]);
		expect((await service.hasAccess(USER)).data).toBe(true);
	});

	test('without any granting plan there is no access', async () => {
		store.setSubscriptions([access('cancelled', EARLIER)]);
		store.setCovering([access('paused', LATER)]);
		expect((await service.hasAccess(USER)).data).toBe(false);
	});

	test('fails with database_error when the subscriptions cannot be read', async () => {
		const failing = tierService({ now: () => NOW, repository: { ...store.repository, listCoveringSubscriptions: () => Promise.reject(new Error('down')) } });
		expect((await failing.hasAccess(USER)).error?.code).toBe('database_error');
	});
});

describe('accessFor', () => {
	test('everyone has access without billing', async () => {
		expect((await accessFor(null, USER)).data).toBe(true);
	});

	test('asks the tiers with billing', async () => {
		expect((await accessFor(service, USER)).data).toBe(false);
	});
});

describe('entitlement', () => {
	test('gives the quotas of the entitling subscription tier', async () => {
		store.setSubscriptions([access('cancelled', LATER, tierRow('agency', { maxTemplatesPerWorkspace: null, maxWorkspaces: 15 }))]);
		const result = await service.entitlement(USER);
		expect(result.data).toEqual({
			limited: true,
			tier: {
				id: 'tier-agency',
				key: 'agency',
				name: 'agency',
				quotas: {
					apiKeysPerWorkspace: 10,
					auditRetentionDays: 90,
					editorsPerWorkspace: 5,
					rateLimitPerMinute: 600,
					rendersPerMonth: 50_000,
					storageBytes: 2_147_483_648,
					templatesPerWorkspace: null,
					workspaces: 15,
				},
			},
		});
	});

	test('a user without an entitling subscription is limited with no tier', async () => {
		store.setSubscriptions([access('cancelled', EARLIER)]);
		expect((await service.entitlement(USER)).data).toEqual({ limited: true, tier: null });
	});

	test('a plan without a tier gives no tier', async () => {
		store.setSubscriptions([access('authorized', LATER, null)]);
		expect((await service.entitlement(USER)).data).toEqual({ limited: true, tier: null });
	});

	test('fails with database_error when the subscriptions cannot be read', async () => {
		const failing = tierService({ now: () => NOW, repository: { ...store.repository, listAccessSubscriptions: () => Promise.reject(new Error('down')) } });
		expect((await failing.entitlement(USER)).error?.code).toBe('database_error');
	});
});

describe('entitlementFor', () => {
	test('is unlimited without billing', async () => {
		expect((await entitlementFor(null, USER)).data).toEqual(UNLIMITED);
	});

	test('asks the tiers with billing', async () => {
		store.setSubscriptions([access('authorized', LATER)]);
		const result = await entitlementFor(service, USER);
		expect(result.data).toMatchObject({ limited: true, tier: { key: 'pro' } });
	});
});

describe('list', () => {
	test('lists the active tiers in order with their monthly and annual price', async () => {
		store.tiers.set('agency', tierRow('agency', { position: 1 }));
		store.tiers.set('pro', tierRow('pro'));
		store.tiers.set('old', tierRow('old', { active: false }));
		store.plans.push(
			planRow('pro-monthly'),
			planRow('pro-annual', { amount: 350, frequency: 12 }),
			planRow('agency-monthly', { amount: 109, tierId: 'tier-agency' }),
			planRow('pro-weekly', { frequency: 7, frequencyType: 'days' }),
			planRow('pro-retired', { active: false, amount: 1 })
		);

		const result = await service.list();
		expect(result.data?.map(tier => tier.key)).toEqual(['pro', 'agency']);
		expect(result.data?.[0]?.prices).toEqual({ annual: { amount: 350, currency: 'PEN', planId: 'pro-annual' }, monthly: { amount: 35, currency: 'PEN', planId: 'pro-monthly' } });
		expect(result.data?.[1]?.prices).toEqual({ annual: null, monthly: { amount: 109, currency: 'PEN', planId: 'agency-monthly' } });
		expect(result.data?.[0]).not.toHaveProperty('id');
	});
});

describe('upsert', () => {
	const quotas = {
		apiKeysPerWorkspace: null,
		auditRetentionDays: 365,
		editorsPerWorkspace: 25,
		rateLimitPerMinute: 3000,
		rendersPerMonth: 500_000,
		storageBytes: 21_474_836_480,
		templatesPerWorkspace: null,
		workspaces: 15,
	};

	test('creates a tier, then updates it by key', async () => {
		const created = await service.upsert({ key: 'agency', name: 'Agency', position: 1, quotas });
		expect(created.data).toMatchObject({ key: 'agency', name: 'Agency', quotas });
		const updated = await service.upsert({ key: 'agency', name: 'Agency', position: 1, quotas: { ...quotas, workspaces: 20 } });
		expect(updated.data?.id).toBe(created.data?.id ?? '');
		expect(updated.data?.quotas.workspaces).toBe(20);
		expect(store.tiers.get('agency')?.maxStorageBytes).toBe(21_474_836_480);
	});

	test('rejects an invalid key or quota', async () => {
		expect((await service.upsert({ key: 'Pro Plan', name: 'Pro', quotas })).error?.code).toBe('invalid_input');
		expect((await service.upsert({ key: 'pro', name: 'Pro', quotas: { ...quotas, workspaces: -1 } })).error?.code).toBe('invalid_input');
		expect((await service.upsert({ key: 'pro', name: 'Pro', quotas: { ...quotas, workspaces: 1.5 } })).error?.code).toBe('invalid_input');
		expect(store.tiers.size).toBe(0);
	});
});
