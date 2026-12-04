/**
 * The stored tiers, in PostgreSQL. Subscriptions are filtered by the user they
 * are given.
 *
 * @module
 */

import { db } from '@templr/database';
import { billingPlans, billingSubscriptions, billingTiers } from '@templr/database/schema';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { TierRepository } from './service';

/** The {@link TierRepository} of the app's database. */
export const databaseTierRepository: TierRepository = {
	async listAccessSubscriptions(userId) {
		const rows = await db
			.select({ paidUntil: billingSubscriptions.paidUntil, status: billingSubscriptions.status, tier: billingTiers })
			.from(billingSubscriptions)
			.leftJoin(billingPlans, eq(billingPlans.id, billingSubscriptions.planId))
			.leftJoin(billingTiers, eq(billingTiers.id, billingPlans.tierId))
			.where(and(eq(billingSubscriptions.userId, userId), inArray(billingSubscriptions.status, ['authorized', 'cancelled'])));
		return rows;
	},

	async listActivePlans() {
		return await db.select().from(billingPlans).where(eq(billingPlans.active, true)).orderBy(asc(billingPlans.position), asc(billingPlans.createdAt));
	},

	async listActiveTiers() {
		return await db.select().from(billingTiers).where(eq(billingTiers.active, true)).orderBy(asc(billingTiers.position), asc(billingTiers.createdAt));
	},

	async upsertTier(values) {
		const [row] = await db
			.insert(billingTiers)
			.values(values)
			.onConflictDoUpdate({ set: { ...values, updatedAt: new Date() }, target: billingTiers.key })
			.returning();
		if (row === undefined) throw new Error('The upsert returned no row.');
		return row;
	},
};
