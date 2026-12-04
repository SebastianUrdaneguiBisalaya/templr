import { describe, expect, test } from 'bun:test';
import type { PublicTier } from '@templr/billing';
import { BillingError, type BillingResult } from '@templr/billing/errors';
import { type BillingTiersDeps, billingTiersResponse } from './tiers';

const PRO: PublicTier = {
	key: 'pro',
	name: 'Pro',
	prices: { annual: { amount: 350, currency: 'PEN', planId: 'plan-annual' }, monthly: { amount: 35, currency: 'PEN', planId: 'plan-monthly' } },
	quotas: {
		apiKeysPerWorkspace: 10,
		auditRetentionDays: 90,
		editorsPerWorkspace: 5,
		rateLimitPerMinute: 600,
		rendersPerMonth: 50_000,
		storageBytes: 2_147_483_648,
		templatesPerWorkspace: 100,
		workspaces: 3,
	},
};

const billing = (listed: BillingResult<readonly PublicTier[]>): BillingTiersDeps => ({ tiers: { list: () => Promise.resolve(listed) } });

describe('billingTiersResponse', () => {
	test('answers 404 when billing is not configured', async () => {
		expect((await billingTiersResponse(null)).status).toBe(404);
	});

	test('lists the tiers with a shared cache', async () => {
		const response = await billingTiersResponse(billing({ data: [PRO], ok: true }));
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ tiers: [PRO] });
		expect(response.headers.get('cache-control')).toContain('s-maxage=300');
	});

	test('answers 500 without details when the tiers cannot be read', async () => {
		const response = await billingTiersResponse(billing({ error: new BillingError('database_error', 'down'), ok: false }));
		expect(response.status).toBe(500);
		expect(await response.text()).toBe('');
		expect(response.headers.get('cache-control')).toBe('no-store');
	});
});
