/**
 * The tiers and what a user is entitled to, over the stored rows, so they run
 * without a database in tests.
 *
 * - The public tiers list the active tiers with their monthly and annual price.
 * - A user is entitled to a tier while their subscription is `authorized`, or
 *   `cancelled` with the paid period not yet ended (`paid_until` in the
 *   future). `pending` and `paused` subscriptions entitle nothing.
 * - Quotas only exist when billing is enabled: without billing (self-hosted)
 *   {@link entitlementFor} answers {@link UNLIMITED}.
 *
 * @module
 */

import { attempt, type BillingResult, failure, fromZodError, success } from '../errors';
import type { BillingPlanRow, BillingSubscriptionRow } from '../manage/schemas';
import { type BillingTier, type BillingTierRow, type PublicTier, type TierValues, toBillingTier, toPublicTiers, toTierValues, type UpsertTierInput, upsertTierInputSchema } from './schemas';

/** A subscription that may entitle its user, with the tier of its plan. */
export interface AccessSubscription extends Pick<BillingSubscriptionRow, 'paidUntil' | 'status'> {
	/** The tier of the subscription's plan; `null` when the plan has none. */
	readonly tier: BillingTierRow | null;
}

/**
 * What a user may use:
 *
 * - `limited: false`: billing is not enabled, so nothing is limited.
 * - `limited: true`: the quotas of `tier` apply; with no tier the user has no plan.
 */
export type Entitlement = { readonly limited: false } | { readonly limited: true; readonly tier: BillingTier | null };

/** The entitlement of every user when billing is not enabled. */
export const UNLIMITED: Entitlement = { limited: false };

/** The stored tiers, plans and subscriptions the tiers need. */
export interface TierRepository {
	/** The user's `authorized` and `cancelled` subscriptions, with the tier of their plan. */
	readonly listAccessSubscriptions: (userId: string) => Promise<readonly AccessSubscription[]>;
	/** The active plans, in page order. */
	readonly listActivePlans: () => Promise<readonly BillingPlanRow[]>;
	/** The active tiers, in page order. */
	readonly listActiveTiers: () => Promise<readonly BillingTierRow[]>;
	/** Inserts the tier, or updates the one with the same key, and returns its row. */
	readonly upsertTier: (values: TierValues) => Promise<BillingTierRow>;
}

/** What the tiers depend on. */
export interface TierServiceDeps {
	/** Returns the current time. */
	readonly now: () => Date;
	/** The stored rows. */
	readonly repository: TierRepository;
}

/** The tier operations. */
export interface TierService {
	/** What the user is entitled to; never {@link UNLIMITED}, since this service only exists with billing. */
	readonly entitlement: (userId: string) => Promise<BillingResult<Entitlement>>;
	/** The active tiers with their prices and quotas, for the public plans page. */
	readonly list: () => Promise<BillingResult<readonly PublicTier[]>>;
	/** Creates a tier, or updates the one with the same key. For operators; no user is involved. */
	readonly upsert: (input: UpsertTierInput) => Promise<BillingResult<BillingTier>>;
}

/**
 * The subscription that entitles its user: an `authorized` one, otherwise a
 * `cancelled` one whose paid period has not ended.
 *
 * @param subscriptions - The user's subscriptions.
 * @param now - The current time.
 */
export function entitlingSubscription<T extends Pick<BillingSubscriptionRow, 'paidUntil' | 'status'>>(subscriptions: readonly T[], now: Date): T | undefined {
	return subscriptions.find(row => row.status === 'authorized') ?? subscriptions.find(row => row.status === 'cancelled' && row.paidUntil !== null && row.paidUntil.getTime() > now.getTime());
}

/**
 * Creates the tier operations.
 *
 * @param deps - The repository and the clock.
 */
export function tierService(deps: TierServiceDeps): TierService {
	const { now, repository } = deps;
	return {
		async entitlement(userId) {
			const read = await attempt('Could not read the subscriptions.', () => repository.listAccessSubscriptions(userId));
			if (!read.ok) return read;
			const tier = entitlingSubscription(read.data, now())?.tier;
			return success({ limited: true, tier: tier ? toBillingTier(tier) : null });
		},

		async list() {
			const read = await attempt('Could not read the tiers.', () => Promise.all([repository.listActiveTiers(), repository.listActivePlans()]));
			if (!read.ok) return read;
			const [tiers, plans] = read.data;
			return success(toPublicTiers(tiers, plans));
		},

		async upsert(input) {
			const parsed = upsertTierInputSchema.safeParse(input);
			if (!parsed.success) return failure(fromZodError('invalid_input', 'Invalid tier.', parsed.error));
			const stored = await attempt('Could not store the tier.', () => repository.upsertTier(toTierValues(parsed.data)));
			return stored.ok ? success(toBillingTier(stored.data)) : stored;
		},
	};
}

/**
 * What the user is entitled to on this instance: {@link UNLIMITED} when
 * billing is not enabled (`tiers` is `null`), otherwise their tier.
 *
 * @param tiers - The tiers of the instance, or `null` without billing.
 * @param userId - The user, from the session.
 */
export async function entitlementFor(tiers: Pick<TierService, 'entitlement'> | null, userId: string): Promise<BillingResult<Entitlement>> {
	return tiers ? await tiers.entitlement(userId) : success(UNLIMITED);
}
