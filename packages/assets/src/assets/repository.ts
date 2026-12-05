/**
 * Where asset records are stored, behind an interface so the assets logic
 * can be tested without a database. Every query is filtered by workspace.
 *
 * @module
 */

import { db } from '@templr/database';
import { afterCursor, countOf, cursorTimestamp, type Page, type PageQuery, toPage } from '@templr/database/pagination';
import { assets } from '@templr/database/schema';
import { and, count, desc, eq } from 'drizzle-orm';

/** An asset record. */
export interface AssetRecord {
	readonly contentType: string;
	readonly createdAt: Date;
	readonly id: string;
	readonly key: string;
	readonly name: string | null;
	readonly sizeBytes: number;
	readonly status: 'pending' | 'ready';
	readonly workspaceId: string;
}

/** A new, pending asset. */
export interface NewAsset {
	readonly contentType: string;
	readonly key: string;
	readonly name: string | null;
	readonly sizeBytes: number;
	readonly workspaceId: string;
}

/** The asset record operations. Methods throw on database failures. */
export interface AssetRepository {
	/** Reads an asset of the workspace, or `null`. */
	find(workspaceId: string, assetId: string): Promise<AssetRecord | null>;
	/** Records a pending asset. */
	insert(asset: NewAsset): Promise<AssetRecord>;
	/** Lists the workspace's ready assets, newest first. */
	listReady(workspaceId: string, query: PageQuery): Promise<Page<AssetRecord>>;
	/** Marks an asset ready with its stored size. */
	markReady(workspaceId: string, assetId: string, sizeBytes: number): Promise<AssetRecord | null>;
	/** Deletes an asset record of the workspace; `false` when there was none. */
	remove(workspaceId: string, assetId: string): Promise<boolean>;
}

const columns = {
	contentType: assets.contentType,
	createdAt: assets.createdAt,
	id: assets.id,
	key: assets.key,
	name: assets.name,
	sizeBytes: assets.sizeBytes,
	status: assets.status,
	workspaceId: assets.workspaceId,
};

/** The PostgreSQL asset repository. */
export const databaseAssetRepository: AssetRepository = {
	async find(workspaceId, assetId) {
		const [row] = await db
			.select(columns)
			.from(assets)
			.where(and(eq(assets.workspaceId, workspaceId), eq(assets.id, assetId)))
			.limit(1);
		return row ?? null;
	},

	async insert(asset) {
		const [row] = await db.insert(assets).values(asset).returning(columns);
		if (!row) throw new Error('The asset was not inserted.');
		return row;
	},

	async listReady(workspaceId, query) {
		const filters = and(eq(assets.workspaceId, workspaceId), eq(assets.status, 'ready'));
		const [rows, counted] = await Promise.all([
			db
				.select({ ...columns, cursorAt: cursorTimestamp(assets.createdAt) })
				.from(assets)
				.where(and(filters, query.cursor ? afterCursor(assets.createdAt, assets.id, query.cursor) : undefined))
				.orderBy(desc(assets.createdAt), desc(assets.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(assets).where(filters),
		]);
		return toPage(rows, query.limit, countOf(counted));
	},

	async markReady(workspaceId, assetId, sizeBytes) {
		const [row] = await db
			.update(assets)
			.set({ sizeBytes, status: 'ready' })
			.where(and(eq(assets.workspaceId, workspaceId), eq(assets.id, assetId)))
			.returning(columns);
		return row ?? null;
	},

	async remove(workspaceId, assetId) {
		const deleted = await db
			.delete(assets)
			.where(and(eq(assets.workspaceId, workspaceId), eq(assets.id, assetId)))
			.returning({ id: assets.id });
		return deleted.length > 0;
	},
};
