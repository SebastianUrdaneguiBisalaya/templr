/**
 * The stored brand kits, in PostgreSQL. Every query is filtered by the
 * workspace it is given. The writes that change which brand kit is the
 * default lock the workspace row first, so concurrent ones run one after the
 * other and a workspace never ends up with two defaults.
 *
 * @module
 */

import { db } from '@templr/database';
import { brandKits, organization } from '@templr/database/schema';
import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';
import type { BrandKitRepository } from './service';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const summaryColumns = {
	createdAt: brandKits.createdAt,
	id: brandKits.id,
	isDefault: brandKits.isDefault,
	name: brandKits.name,
	updatedAt: brandKits.updatedAt,
	workspaceId: brandKits.workspaceId,
};

const byId = (workspaceId: string, id: string) => and(eq(brandKits.workspaceId, workspaceId), eq(brandKits.id, id));

/** The order of the lists: the default first, then by name. */
const listOrder = [desc(brandKits.isDefault), asc(sql`lower(${brandKits.name})`), asc(brandKits.id)];

/** Changing which brand kit is the default does not count as an edit: `updated_at` keeps its value. */
const keepUpdatedAt = sql`${brandKits.updatedAt}`;

/** Locks the workspace row until the transaction ends. */
async function lockWorkspace(tx: Transaction, workspaceId: string): Promise<void> {
	await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, workspaceId)).for('update');
}

/** The {@link BrandKitRepository} of the app's database. */
export const databaseBrandKitRepository: BrandKitRepository = {
	async find(workspaceId, id) {
		const [row] = await db.select().from(brandKits).where(byId(workspaceId, id)).limit(1);
		return row;
	},

	async insert(values) {
		return await db.transaction(async tx => {
			await lockWorkspace(tx, values.workspaceId);
			const [current] = await tx
				.select({ id: brandKits.id })
				.from(brandKits)
				.where(and(eq(brandKits.workspaceId, values.workspaceId), eq(brandKits.isDefault, true)))
				.limit(1);
			const [row] = await tx
				.insert(brandKits)
				.values({ ...values, isDefault: current === undefined })
				.returning();
			if (row === undefined) throw new Error('The insert returned no row.');
			return row;
		});
	},

	async list(workspaceId) {
		return await db
			.select(summaryColumns)
			.from(brandKits)
			.where(eq(brandKits.workspaceId, workspaceId))
			.orderBy(...listOrder);
	},

	async listWithSettings(workspaceId) {
		return await db
			.select()
			.from(brandKits)
			.where(eq(brandKits.workspaceId, workspaceId))
			.orderBy(...listOrder);
	},

	async makeDefault(workspaceId, id) {
		return await db.transaction(async tx => {
			await lockWorkspace(tx, workspaceId);
			const [target] = await tx.select({ id: brandKits.id }).from(brandKits).where(byId(workspaceId, id)).limit(1);
			if (target === undefined) return undefined;
			await tx
				.update(brandKits)
				.set({ isDefault: false, updatedAt: keepUpdatedAt })
				.where(and(eq(brandKits.workspaceId, workspaceId), eq(brandKits.isDefault, true), ne(brandKits.id, id)));
			const [row] = await tx.update(brandKits).set({ isDefault: true, updatedAt: keepUpdatedAt }).where(byId(workspaceId, id)).returning();
			return row;
		});
	},

	async remove(workspaceId, id) {
		return await db.transaction(async tx => {
			await lockWorkspace(tx, workspaceId);
			const [deleted] = await tx.delete(brandKits).where(byId(workspaceId, id)).returning({ id: brandKits.id, isDefault: brandKits.isDefault, name: brandKits.name });
			if (deleted === undefined) return undefined;
			if (deleted.isDefault) {
				const [next] = await tx.select({ id: brandKits.id }).from(brandKits).where(eq(brandKits.workspaceId, workspaceId)).orderBy(desc(brandKits.updatedAt), desc(brandKits.id)).limit(1);
				if (next) await tx.update(brandKits).set({ isDefault: true, updatedAt: keepUpdatedAt }).where(byId(workspaceId, next.id));
			}
			return { id: deleted.id, name: deleted.name };
		});
	},

	async update(workspaceId, id, changes) {
		const [row] = await db.update(brandKits).set(changes).where(byId(workspaceId, id)).returning();
		return row;
	},
};
