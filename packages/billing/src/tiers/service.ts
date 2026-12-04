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
 * - A user has access to the cloud while they are entitled to a tier, or while
 *   the owner of a workspace they belong to is: the owner's plan covers the
 *   invited members. Without billing {@link accessFor} always grants access.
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
	/**
	 * The `authorized` and `cancelled` subscriptions of the user and of the
	 * owners of every workspace the user belongs to, with the tier of their plan.
	 */
	readonly listCoveringSubscriptions: (userId: string) => Promise<readonly AccessSubscription[]>;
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
	/** Whether the user may use the cloud: their own plan, or the plan of the owner of a workspace they belong to. */
	readonly hasAccess: (userId: string) => Promise<BillingResult<boolean>>;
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
	return subscriptions.find(row => row.status === 'authorized') ?? subscriptions.find(row => isPaidCancelled(row, now));
}

/**
 * Whether a subscription is cancelled but its paid period has not ended, so
 * its plan still applies and another plan cannot be subscribed to yet.
 *
 * @param subscription - The subscription's status and end of the paid period.
 * @param now - The current time.
 */
export function isPaidCancelled(subscription: Pick<BillingSubscriptionRow, 'paidUntil' | 'status'>, now: Date): boolean {
	return subscription.status === 'cancelled' && subscription.paidUntil !== null && subscription.paidUntil.getTime() > now.getTime();
}

/**
 * Whether any of these subscriptions grants access: it entitles (see
 * {@link entitlingSubscription}) and its plan has a tier.
 *
 * @param subscriptions - The subscriptions of the user and of the owners of their workspaces.
 * @param now - The current time.
 */
export function grantsAccess(subscriptions: readonly AccessSubscription[], now: Date): boolean {
	return subscriptions.some(row => row.tier !== null && (row.status === 'authorized' || isPaidCancelled(row, now)));
}

/**
 * Creates the tier operations.
 *
 * @param deps - The repository and the clock.
 */
export function tierService(deps: TierServiceDeps): TierService {
	const { now, repository } = deps;
	return {
		async hasAccess(userId) {
			const read = await attempt('Could not read the subscriptions.', () => repository.listCoveringSubscriptions(userId));
			return read.ok ? success(grantsAccess(read.data, now())) : read;
		},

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

/**
 * Whether the user may use the cloud on this instance: always without billing
 * (`tiers` is `null`), otherwise {@link TierService.hasAccess}.
 *
 * @param tiers - The tiers of the instance, or `null` without billing.
 * @param userId - The user, from the session.
 */
export async function accessFor(tiers: Pick<TierService, 'hasAccess'> | null, userId: string): Promise<BillingResult<boolean>> {
	return tiers ? await tiers.hasAccess(userId) : success(true);
}
