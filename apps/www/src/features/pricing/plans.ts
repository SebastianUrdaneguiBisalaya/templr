/**
 * The plans of the pricing section: Templr self-hosted and the Templr Cloud
 * tiers. Prices and quotas mirror the Pro and Agency tiers and plans set up
 * in billing (`packages/billing`, `billing:upsert-tier` and
 * `billing:create-plan`): change them here when those change.
 *
 * @module
 */

import type { Translation } from '@templr/i18n';

/** How often a cloud plan is billed. */
export type BillingPeriod = 'monthly' | 'yearly';

/** A plan of the pricing table. */
export type PlanId = 'selfHosted' | 'pro' | 'agency';

/** A quota row of the pricing table, as a key of `landing.pricing.quotas`. */
export type QuotaKey = keyof Translation['landing']['pricing']['quotas'];

/** What a cloud plan costs, in PEN: a month, or a whole year when billed yearly. */
export interface PlanPrices {
	readonly monthly: number;
	readonly yearly: number;
}

/** A plan: free (`prices` is `null`) or paid, and where its button leads. */
export interface Plan {
	readonly cta: 'selfHostingDocs' | 'signUp';
	/** The featured plan, highlighted in the table. */
	readonly highlighted: boolean;
	readonly id: PlanId;
	readonly prices: PlanPrices | null;
}

/** The value of a quota for a plan. */
export type QuotaValue =
	| { readonly kind: 'count'; readonly value: number }
	| { readonly kind: 'perMinute'; readonly value: number }
	| { readonly kind: 'gigabytes'; readonly value: number }
	| { readonly kind: 'days'; readonly value: number }
	| { readonly kind: 'noLimit' }
	| { readonly kind: 'ownBucket' }
	| { readonly kind: 'yes' }
	| { readonly kind: 'no' };

/** A row of the pricing table: a quota and its values (joined with `·`) for each plan. */
export interface QuotaRow {
	readonly key: QuotaKey;
	readonly values: Readonly<Record<PlanId, readonly QuotaValue[]>>;
}

/** The plans, in the order of the table columns. */
export const PLANS: readonly Plan[] = [
	{ id: 'selfHosted', prices: null, highlighted: false, cta: 'selfHostingDocs' },
	{ id: 'pro', prices: { monthly: 35, yearly: 350 }, highlighted: true, cta: 'signUp' },
	{ id: 'agency', prices: { monthly: 109, yearly: 1090 }, highlighted: false, cta: 'signUp' },
];

const NO_LIMIT: QuotaValue = { kind: 'noLimit' };

/** The quotas of each plan. Self-hosted instances have no quotas. */
export const QUOTA_ROWS: readonly QuotaRow[] = [
	{ key: 'workspaces', values: { selfHosted: [NO_LIMIT], pro: [{ kind: 'count', value: 3 }], agency: [{ kind: 'count', value: 15 }] } },
	{ key: 'editors', values: { selfHosted: [NO_LIMIT], pro: [{ kind: 'count', value: 5 }], agency: [{ kind: 'count', value: 25 }] } },
	{ key: 'templates', values: { selfHosted: [NO_LIMIT], pro: [{ kind: 'count', value: 100 }], agency: [NO_LIMIT] } },
	{ key: 'renders', values: { selfHosted: [NO_LIMIT], pro: [{ kind: 'count', value: 50_000 }], agency: [{ kind: 'count', value: 500_000 }] } },
	{
		key: 'apiKeys',
		values: {
			selfHosted: [NO_LIMIT],
			pro: [
				{ kind: 'count', value: 10 },
				{ kind: 'perMinute', value: 600 },
			],
			agency: [NO_LIMIT, { kind: 'perMinute', value: 3000 }],
		},
	},
	{ key: 'storage', values: { selfHosted: [{ kind: 'ownBucket' }], pro: [{ kind: 'gigabytes', value: 2 }], agency: [{ kind: 'gigabytes', value: 20 }] } },
	{ key: 'auditLog', values: { selfHosted: [NO_LIMIT], pro: [{ kind: 'days', value: 90 }], agency: [{ kind: 'days', value: 365 }] } },
	{ key: 'commercialUse', values: { selfHosted: [{ kind: 'no' }], pro: [{ kind: 'yes' }], agency: [{ kind: 'yes' }] } },
];

/** What a plan costs a month in `period`: a twelfth of the yearly price, rounded, when billed yearly. */
export function monthlyPrice(prices: PlanPrices, period: BillingPeriod): number {
	return period === 'monthly' ? prices.monthly : Math.round(prices.yearly / 12);
}

/** How much cheaper, in percent, billing a plan yearly is than paying twelve months. */
export function yearlyDiscount(prices: PlanPrices): number {
	return Math.round((1 - prices.yearly / (prices.monthly * 12)) * 100);
}
