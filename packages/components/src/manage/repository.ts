/**
 * The stored components, in PostgreSQL. Every query is filtered by the
 * workspace it is given.
 *
 * @module
 */

import { db } from '@templr/database';
import { afterCursor, countOf, cursorOrder, cursorTimestamp, toPage } from '@templr/database/pagination';
import { components } from '@templr/database/schema';
import { and, count, eq } from 'drizzle-orm';
import type { ComponentRepository } from './service';

const summaryColumns = {
	createdAt: components.createdAt,
	id: components.id,
	name: components.name,
	updatedAt: components.updatedAt,
	workspaceId: components.workspaceId,
};

const byId = (workspaceId: string, id: string) => and(eq(components.workspaceId, workspaceId), eq(components.id, id));

/** The {@link ComponentRepository} of the app's database. */
export const databaseComponentRepository: ComponentRepository = {
	async find(workspaceId, id) {
		const [row] = await db.select().from(components).where(byId(workspaceId, id)).limit(1);
		return row;
	},

	async insert(values) {
		const [row] = await db.insert(components).values(values).returning();
		if (row === undefined) throw new Error('The insert returned no row.');
		return row;
	},

	async list(workspaceId, query) {
		const filters = eq(components.workspaceId, workspaceId);
		const [rows, counted] = await Promise.all([
			db
				.select({ ...summaryColumns, cursorAt: cursorTimestamp(components.updatedAt) })
				.from(components)
				.where(and(filters, query.cursor ? afterCursor(components.updatedAt, components.id, query.cursor, query.order) : undefined))
				.orderBy(...cursorOrder(components.updatedAt, components.id, query.order))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(components).where(filters),
		]);
		return toPage(rows, query.limit, countOf(counted));
	},

	async remove(workspaceId, id) {
		const [row] = await db.delete(components).where(byId(workspaceId, id)).returning({ id: components.id, name: components.name });
		return row;
	},

	async update(workspaceId, id, changes) {
		const [row] = await db.update(components).set(changes).where(byId(workspaceId, id)).returning();
		return row;
	},
};
