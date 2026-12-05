/**
 * Where asset records are stored, behind an interface so the assets logic
 * can be tested without a database. Every query is filtered by workspace.
 *
 * @module
 */

import { db } from '@templr/database';
import { afterCursor, countOf, cursorTimestamp, type Page, type PageQuery, toPage } from '@templr/database/pagination';
import { assetFolders, assets } from '@templr/database/schema';
import { and, count, desc, eq, isNull } from 'drizzle-orm';

/** An asset record. */
export interface AssetRecord {
	readonly contentType: string;
	readonly createdAt: Date;
	readonly description: string | null;
	readonly folderId: string | null;
	readonly height: number | null;
	readonly id: string;
	readonly key: string;
	readonly name: string | null;
	readonly sizeBytes: number;
	readonly status: 'pending' | 'ready';
	readonly width: number | null;
	readonly workspaceId: string;
}

/** A new, pending asset. */
export interface NewAsset {
	readonly contentType: string;
	readonly folderId: string | null;
	readonly height: number | null;
	readonly key: string;
	readonly name: string | null;
	readonly sizeBytes: number;
	readonly width: number | null;
	readonly workspaceId: string;
}

/** Which images a list returns: every image of the workspace, or those of one folder (`null` for the root). */
export type AssetScope = 'all' | { readonly folderId: string | null };

/** The changes to an asset; a missing field is kept. */
export interface AssetChanges {
	readonly description?: string | null;
	readonly folderId?: string | null;
}

/** The asset record operations. Methods throw on database failures. */
export interface AssetRepository {
	/** Reads an asset of the workspace, or `null`. */
	find(workspaceId: string, assetId: string): Promise<AssetRecord | null>;
	/** Whether the workspace has this live folder. */
	hasFolder(workspaceId: string, folderId: string): Promise<boolean>;
	/** Records a pending asset. */
	insert(asset: NewAsset): Promise<AssetRecord>;
	/** Lists the workspace's ready assets in the scope, newest first. */
	listReady(workspaceId: string, query: PageQuery, scope: AssetScope): Promise<Page<AssetRecord>>;
	/** Marks an asset ready with its stored size. */
	markReady(workspaceId: string, assetId: string, sizeBytes: number): Promise<AssetRecord | null>;
	/** Deletes an asset record of the workspace; `false` when there was none. */
	remove(workspaceId: string, assetId: string): Promise<boolean>;
	/** Changes an asset of the workspace; `null` when there was none. */
	update(workspaceId: string, assetId: string, changes: AssetChanges): Promise<AssetRecord | null>;
}

const columns = {
	contentType: assets.contentType,
	createdAt: assets.createdAt,
	description: assets.description,
	folderId: assets.folderId,
	height: assets.height,
	id: assets.id,
	key: assets.key,
	name: assets.name,
	sizeBytes: assets.sizeBytes,
	status: assets.status,
	width: assets.width,
	workspaceId: assets.workspaceId,
};

/** The condition of a scope; none for every image. */
function inScope(scope: AssetScope) {
	if (scope === 'all') return undefined;
	return scope.folderId === null ? isNull(assets.folderId) : eq(assets.folderId, scope.folderId);
}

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

	async hasFolder(workspaceId, folderId) {
		const [row] = await db
			.select({ id: assetFolders.id })
			.from(assetFolders)
			.where(and(eq(assetFolders.workspaceId, workspaceId), eq(assetFolders.id, folderId)))
			.limit(1);
		return row !== undefined;
	},

	async insert(asset) {
		const [row] = await db.insert(assets).values(asset).returning(columns);
		if (!row) throw new Error('The asset was not inserted.');
		return row;
	},

	async listReady(workspaceId, query, scope) {
		const filters = and(eq(assets.workspaceId, workspaceId), eq(assets.status, 'ready'), inScope(scope));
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

	async update(workspaceId, assetId, changes) {
		const [row] = await db
			.update(assets)
			.set(changes)
			.where(and(eq(assets.workspaceId, workspaceId), eq(assets.id, assetId)))
			.returning(columns);
		return row ?? null;
	},
};
