/**
 * The tiers sold in the cloud, their quotas and what the public plans page
 * shows of them.
 *
 * @module
 */

import type { billingTiers } from '@templr/database/schema';
import { z } from 'zod';
import type { BillingPlanRow } from '../manage/schemas';

/** A stored tier. */
export type BillingTierRow = typeof billingTiers.$inferSelect;

/** A quota: a non-negative whole number, or `null` for unlimited. */
const quota = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable();

/** Schema of {@link TierQuotas}. */
export const tierQuotasSchema = z.object({
	/** Members with an editing role (owner, admin, editor) per workspace; viewers are never counted. */
	editorsPerWorkspace: quota,
	apiKeysPerWorkspace: quota,
	/** Days of audit log shown. */
	auditRetentionDays: quota,
	/** The highest rate limit, in requests per minute, an API key may be configured with. */
	rateLimitPerMinute: quota,
	/** REST API renders per calendar month, across every workspace the user owns. */
	rendersPerMonth: quota,
	/** Image storage, in bytes, across every workspace the user owns. */
	storageBytes: quota,
	templatesPerWorkspace: quota,
	/** Workspaces the subscribed user may own. */
	workspaces: quota,
});

/** The quotas of a tier; `null` is unlimited. */
export type TierQuotas = Readonly<z.infer<typeof tierQuotasSchema>>;

/** A tier with its quotas. */
export interface BillingTier {
	readonly id: string;
	/** Stable identifier, e.g. `pro`. */
	readonly key: string;
	readonly name: string;
	readonly quotas: TierQuotas;
}

/** The billing periods a tier is sold in. */
export const BILLING_PERIODS = ['monthly', 'annual'] as const;

/** A billing period of a tier. */
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

/** The price of a tier in one period: the plan to subscribe to and its amount. */
export interface TierPrice {
	readonly amount: number;
	readonly currency: string;
	/** The id of the plan in Templr, to subscribe to. */
	readonly planId: string;
}

/** A tier as the public plans page shows it. */
export interface PublicTier extends Omit<BillingTier, 'id'> {
	/** The price of each period; `null` when the tier is not sold in that period. */
	readonly prices: Readonly<Record<BillingPeriod, TierPrice | null>>;
}

/** Schema of {@link UpsertTierInput}. */
export const upsertTierInputSchema = z.object({
	active: z.boolean().default(true),
	key: z
		.string()
		.trim()
		.regex(/^[a-z][a-z0-9-]{0,31}$/, { error: 'The key must be lowercase letters, digits and dashes, starting with a letter.' }),
	name: z.string().trim().min(1).max(100),
	position: z.int().nonnegative().default(0),
	quotas: tierQuotasSchema,
});

/** A tier to create, or to update by its key. */
export type UpsertTierInput = z.input<typeof upsertTierInputSchema>;

/** The stored values of a tier, without its id and timestamps. */
export type TierValues = Omit<BillingTierRow, 'createdAt' | 'id' | 'updatedAt'>;

/** Maps a tier row to a tier. */
export function toBillingTier(row: BillingTierRow): BillingTier {
	return {
		id: row.id,
		key: row.key,
		name: row.name,
		quotas: {
			apiKeysPerWorkspace: row.maxApiKeysPerWorkspace,
			auditRetentionDays: row.auditRetentionDays,
			editorsPerWorkspace: row.maxEditorsPerWorkspace,
			rateLimitPerMinute: row.maxRateLimitPerMinute,
			rendersPerMonth: row.maxRendersPerMonth,
			storageBytes: row.maxStorageBytes,
			templatesPerWorkspace: row.maxTemplatesPerWorkspace,
			workspaces: row.maxWorkspaces,
		},
	};
}

/** Maps a parsed upsert input to the stored values of a tier. */
export function toTierValues(input: z.output<typeof upsertTierInputSchema>): TierValues {
	const { quotas } = input;
	return {
		active: input.active,
		auditRetentionDays: quotas.auditRetentionDays,
		key: input.key,
		maxApiKeysPerWorkspace: quotas.apiKeysPerWorkspace,
		maxEditorsPerWorkspace: quotas.editorsPerWorkspace,
		maxRateLimitPerMinute: quotas.rateLimitPerMinute,
		maxRendersPerMonth: quotas.rendersPerMonth,
		maxStorageBytes: quotas.storageBytes,
		maxTemplatesPerWorkspace: quotas.templatesPerWorkspace,
		maxWorkspaces: quotas.workspaces,
		name: input.name,
		position: input.position,
	};
}

/**
 * The period a plan is billed in: every month is `monthly`, every 12 months
 * is `annual`; any other recurrence is not offered on the plans page.
 *
 * @param plan - The plan's recurrence.
 */
export function periodOf(plan: Pick<BillingPlanRow, 'frequency' | 'frequencyType'>): BillingPeriod | null {
	if (plan.frequencyType !== 'months') return null;
	if (plan.frequency === 1) return 'monthly';
	if (plan.frequency === 12) return 'annual';
	return null;
}

/**
 * Builds the public tiers from the active tiers and plans, in tier order. A
 * tier gets the first active plan of each period, in plan order.
 *
 * @param tiers - The active tiers, in page order.
 * @param plans - The active plans, in page order.
 */
export function toPublicTiers(tiers: readonly BillingTierRow[], plans: readonly BillingPlanRow[]): readonly PublicTier[] {
	return tiers.map(row => {
		const { key, name, quotas } = toBillingTier(row);
		const priceOf = (period: BillingPeriod): TierPrice | null => {
			const plan = plans.find(candidate => candidate.tierId === row.id && periodOf(candidate) === period);
			return plan ? { amount: plan.amount, currency: plan.currency, planId: plan.id } : null;
		};
		return { key, name, quotas, prices: { annual: priceOf('annual'), monthly: priceOf('monthly') } };
	});
}
