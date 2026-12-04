/**
 * The stored tiers, in PostgreSQL. Subscriptions are filtered by the user they
 * are given.
 *
 * @module
 */

import { db } from '@templr/database';
import { billingPlans, billingSubscriptions, billingTiers, member } from '@templr/database/schema';
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { TierRepository } from './service';

/** The memberships of the user whose access is checked, joined to the owners of the same workspaces. */
const membership = alias(member, 'membership');

/** The subscriptions that may grant access, with the tier of their plan. */
function accessSubscriptions() {
	return db
		.select({ paidUntil: billingSubscriptions.paidUntil, status: billingSubscriptions.status, tier: billingTiers })
		.from(billingSubscriptions)
		.leftJoin(billingPlans, eq(billingPlans.id, billingSubscriptions.planId))
		.leftJoin(billingTiers, eq(billingTiers.id, billingPlans.tierId));
}

const ACCESS_STATUSES = ['authorized', 'cancelled'] as const;

/** The {@link TierRepository} of the app's database. */
export const databaseTierRepository: TierRepository = {
	async listCoveringSubscriptions(userId) {
		// Better Auth stores several roles as a comma-separated list.
		const owners = db
			.select({ userId: member.userId })
			.from(member)
			.innerJoin(membership, eq(membership.organizationId, member.organizationId))
			.where(and(eq(membership.userId, userId), sql`'owner' = any(string_to_array(${member.role}, ','))`));
		return await accessSubscriptions().where(and(or(eq(billingSubscriptions.userId, userId), inArray(billingSubscriptions.userId, owners)), inArray(billingSubscriptions.status, ACCESS_STATUSES)));
	},

	async listAccessSubscriptions(userId) {
		return await accessSubscriptions().where(and(eq(billingSubscriptions.userId, userId), inArray(billingSubscriptions.status, ACCESS_STATUSES)));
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
