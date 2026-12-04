/**
 * The stored counts of the quotas, in PostgreSQL, and the monthly render
 * counter. Every count reads the live views, so deleted rows are never counted.
 *
 * @module
 */

import { db } from '@templr/database';
import { apikey, assets, billingRenderUsage, invitation, member, organization, templates, user } from '@templr/database/schema';
import { and, asc, count, eq, gt, inArray, isNull, lt, not, or, type SQL, sql, sum } from 'drizzle-orm';
import { alias, type PgColumn } from 'drizzle-orm/pg-core';
import type { QuotaRepository } from './service';

/** The roles that edit; viewers are never counted. */
const EDITING_ROLES = sql`array['owner', 'admin', 'editor']`;

/** Whether a role column (Better Auth stores several roles as a comma-separated list) holds an editing role. */
const hasEditingRole = (role: SQL | typeof member.role) => sql`string_to_array(${role}, ',') && ${EDITING_ROLES}`;

/** Whether a member role column holds the owner role. */
const ownerRoleOf = (role: PgColumn) => sql`'owner' = any(string_to_array(${role}, ','))`;

/** Whether the member role column holds the owner role. */
const isOwnerRole = ownerRoleOf(member.role);

/** The membership of a workspace's owner, joined next to another membership. */
const ownerMember = alias(member, 'owner_member');

/** The first column of a count query, as a number. */
const first = (rows: readonly { readonly value: number | string | null }[]): number => Number(rows[0]?.value ?? 0);

/** The {@link QuotaRepository} of the app's database. */
export const databaseQuotaRepository: QuotaRepository = {
	async countApiKeys(workspaceId, now) {
		return first(
			await db
				.select({ value: count() })
				.from(apikey)
				.where(and(eq(apikey.referenceId, workspaceId), or(isNull(apikey.expiresAt), gt(apikey.expiresAt, now))))
		);
	},

	async countEditors(workspaceId, now) {
		const [members, invitations] = await Promise.all([
			db
				.select({ value: count() })
				.from(member)
				.where(and(eq(member.organizationId, workspaceId), hasEditingRole(member.role))),
			db
				.select({ value: count() })
				.from(invitation)
				.where(and(eq(invitation.organizationId, workspaceId), eq(invitation.status, 'pending'), gt(invitation.expiresAt, now), hasEditingRole(sql`${invitation.role}`))),
		]);
		return first(members) + first(invitations);
	},

	async countOwnedWorkspaces(userId) {
		return first(
			await db
				.select({ value: count() })
				.from(member)
				.where(and(eq(member.userId, userId), isOwnerRole))
		);
	},

	async countRenders(userId, month) {
		const [row] = await db
			.select({ renders: billingRenderUsage.renders })
			.from(billingRenderUsage)
			.where(and(eq(billingRenderUsage.userId, userId), eq(billingRenderUsage.month, month)))
			.limit(1);
		return row?.renders ?? 0;
	},

	async countTemplates(workspaceId) {
		return first(await db.select({ value: count() }).from(templates).where(eq(templates.workspaceId, workspaceId)));
	},

	async findMemberUser(workspaceId, memberId) {
		const [row] = await db
			.select({ userId: member.userId })
			.from(member)
			.where(and(eq(member.id, memberId), eq(member.organizationId, workspaceId)))
			.limit(1);
		return row?.userId;
	},

	async findWorkspaceOwner(workspaceId) {
		const [row] = await db
			.select({ userId: member.userId })
			.from(member)
			.where(and(eq(member.organizationId, workspaceId), isOwnerRole))
			// A workspace has a single owner; the order only keeps the read deterministic.
			.orderBy(asc(member.createdAt), asc(member.id))
			.limit(1);
		return row?.userId;
	},

	async listOwnedWorkspaces(userId) {
		return await db
			.select({ id: organization.id, name: organization.name })
			.from(member)
			.innerJoin(organization, eq(organization.id, member.organizationId))
			.where(and(eq(member.userId, userId), isOwnerRole))
			.orderBy(asc(organization.name), asc(organization.id));
	},

	async listSharedWorkspaces(userId) {
		return await db
			.select({ id: organization.id, name: organization.name, ownerName: user.name })
			.from(member)
			.innerJoin(organization, eq(organization.id, member.organizationId))
			.leftJoin(ownerMember, and(eq(ownerMember.organizationId, member.organizationId), ownerRoleOf(ownerMember.role)))
			.leftJoin(user, eq(user.id, ownerMember.userId))
			.where(and(eq(member.userId, userId), not(isOwnerRole)))
			.orderBy(asc(organization.name), asc(organization.id));
	},

	async isEditor(workspaceId, memberId) {
		const [row] = await db
			.select({ id: member.id })
			.from(member)
			.where(and(eq(member.id, memberId), eq(member.organizationId, workspaceId), hasEditingRole(member.role)))
			.limit(1);
		return row !== undefined;
	},

	async isMember(workspaceId, userId) {
		const [row] = await db
			.select({ id: member.id })
			.from(member)
			.where(and(eq(member.organizationId, workspaceId), eq(member.userId, userId)))
			.limit(1);
		return row !== undefined;
	},

	async releaseRender(userId, month) {
		await db
			.update(billingRenderUsage)
			.set({ renders: sql`greatest(${billingRenderUsage.renders} - 1, 0)` })
			.where(and(eq(billingRenderUsage.userId, userId), eq(billingRenderUsage.month, month)));
	},

	async reserveRender(userId, month, limit) {
		// One statement, so concurrent renders never count past the limit.
		const rows = await db
			.insert(billingRenderUsage)
			.values({ month, renders: 1, userId })
			.onConflictDoUpdate({
				set: { renders: sql`${billingRenderUsage.renders} + 1`, updatedAt: new Date() },
				target: [billingRenderUsage.userId, billingRenderUsage.month],
				...(limit === null ? {} : { setWhere: lt(billingRenderUsage.renders, limit) }),
			})
			.returning({ renders: billingRenderUsage.renders });
		return rows.length > 0;
	},

	async storageBytes(userId) {
		const owned = db
			.select({ workspaceId: member.organizationId })
			.from(member)
			.where(and(eq(member.userId, userId), isOwnerRole));
		return first(
			await db
				.select({ value: sum(assets.sizeBytes) })
				.from(assets)
				.where(and(inArray(assets.workspaceId, owned), eq(assets.status, 'ready')))
		);
	},
};
