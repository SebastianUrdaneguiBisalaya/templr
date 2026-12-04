import { describe, expect, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import type { BillingOverview, BillingSubscription, UsageOverview } from '@templr/billing';
import { BillingError } from '@templr/billing/errors';
import { type BillingApi, billingOperations } from './operations';

const USER_ID = 'user-from-session';
const PLAN_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';

const subscription: BillingSubscription = {
	amount: 10,
	cancelledAt: null,
	createdAt: new Date('2026-12-03T12:00:00Z'),
	currency: 'USD',
	frequency: 1,
	frequencyType: 'months',
	id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
	nextPaymentAt: new Date('2027-01-03T12:00:00Z'),
	paidUntil: new Date('2027-01-03T12:00:00Z'),
	planId: PLAN_ID,
	status: 'authorized',
};
const overview: BillingOverview = { payments: [], plans: [], plansByPeriod: { annual: [], monthly: [] }, subscription };
const usage: UsageOverview = {
	ownedWorkspaces: [],
	renders: { limit: 50_000, used: 12 },
	sharedWorkspaces: [{ id: PLAN_ID, name: 'Client', ownerName: 'Ana' }],
	storageBytes: { limit: null, used: 0 },
	workspaces: { limit: 3, used: 1 },
};

/** A fake billing that records the user id of every call. */
function fakeBilling(calls: string[]): BillingApi {
	return {
		cancel: userId => {
			calls.push(userId);
			return Promise.resolve({ data: { ...subscription, status: 'cancelled' }, ok: true });
		},
		overview: userId => {
			calls.push(userId);
			return Promise.resolve({ data: overview, ok: true });
		},
		subscribe: userId => {
			calls.push(userId);
			return Promise.resolve({ error: new BillingError('already_subscribed', 'Cancel first.'), ok: false });
		},
	};
}

function setup(options: { readonly configured?: boolean; readonly signedIn?: boolean } = {}) {
	const calls: string[] = [];
	let refreshes = 0;
	const operations = billingOperations({
		billing: options.configured === false ? null : fakeBilling(calls),
		quotas:
			options.configured === false
				? null
				: {
						usage: userId => {
							calls.push(userId);
							return Promise.resolve({ data: usage, ok: true });
						},
					},
		currentUser: () => Promise.resolve(options.signedIn === false ? { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false } : { data: USER_ID, ok: true }),
		refresh: () => {
			refreshes += 1;
		},
	});
	return { calls, operations, refreshes: () => refreshes };
}

describe('billing operations', () => {
	test('read the plan usage of the session user', async () => {
		const { calls, operations, refreshes } = setup();
		expect(await operations.usage()).toEqual({ data: usage, ok: true });
		expect(calls).toEqual([USER_ID]);
		expect(refreshes()).toBe(0);
	});

	test('answer not_found for the usage without billing', async () => {
		expect(await setup({ configured: false }).operations.usage()).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('read the overview of the session user without refreshing', async () => {
		const { calls, operations, refreshes } = setup();
		expect(await operations.overview()).toEqual({ data: overview, ok: true });
		expect(calls).toEqual([USER_ID]);
		expect(refreshes()).toBe(0);
	});

	test('cancel for the session user and refresh the page', async () => {
		const { calls, operations, refreshes } = setup();
		const result = await operations.cancel();
		expect(result.ok && result.data.status).toBe('cancelled');
		expect(calls).toEqual([USER_ID]);
		expect(refreshes()).toBe(1);
	});

	test('a billing error becomes a plain action error and does not refresh', async () => {
		const { operations, refreshes } = setup();
		const result = await operations.subscribe({ cardTokenId: 'token', payerEmail: 'ada@example.com', planId: PLAN_ID });
		expect(result).toEqual({ error: { code: 'already_subscribed', issues: [], message: 'Cancel first.' }, ok: false });
		expect(refreshes()).toBe(0);
	});

	test('without Mercado Pago every operation is not_found', async () => {
		const { operations } = setup({ configured: false });
		expect((await operations.overview()).ok).toBe(false);
		const cancelled = await operations.cancel();
		expect(cancelled.ok ? null : cancelled.error.code).toBe('not_found');
	});

	test('signed-out callers get unauthorized and billing is never called', async () => {
		const { calls, operations } = setup({ signedIn: false });
		const result = await operations.overview();
		expect(result.ok ? null : result.error.code).toBe('unauthorized');
		expect(calls).toEqual([]);
	});
});
