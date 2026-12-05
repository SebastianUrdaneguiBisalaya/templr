/**
 * Where asset records are stored, behind an interface so the assets logic
 * can be tested without a database. Every query is filtered by workspace.
 *
 * @module
 */

import { db } from '@templr/database';
import { afterCursor, countOf, cursorTimestamp, type Page, type PageQuery, toPage } from '@templr/database/pagination';
import { assetFolders, assets } from '@templr/database/schema';
import { and, count, desc, eq, ilike, isNull, or } from 'drizzle-orm';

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
	/** The object key of the preview; `null` while pending and for images confirmed before previews existed. */
	readonly previewKey: string | null;
	readonly sizeBytes: number;
	readonly status: 'pending' | 'ready';
	readonly width: number | null;
	readonly workspaceId: string;
}

/** A new, pending asset. */
export interface NewAsset {
	readonly contentType: string;
	readonly description?: string | null;
	readonly folderId: string | null;
	readonly key: string;
	readonly name: string | null;
	readonly sizeBytes: number;
	readonly workspaceId: string;
}

/** What is recorded when an asset is confirmed, all read by the server from the stored file. */
export interface ReadyAsset {
	readonly height: number;
	readonly previewKey: string;
	readonly sizeBytes: number;
	readonly width: number;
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
	/** Lists the workspace's ready assets in the scope, newest first; with `search`, only those whose name or description contains it, whatever its case. */
	listReady(workspaceId: string, query: PageQuery, scope: AssetScope, search?: string): Promise<Page<AssetRecord>>;
	/** Marks an asset ready with what the server read from the stored file. */
	markReady(workspaceId: string, assetId: string, ready: ReadyAsset): Promise<AssetRecord | null>;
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
	previewKey: assets.previewKey,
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

/** A `LIKE` pattern matching a text anywhere, with its own `%`, `_` and backslash taken literally. */
function containing(text: string): string {
	return `%${text.replace(/[\\%_]/g, character => `\\${character}`)}%`;
}

/** The condition of a search on the name and the description; none without one. */
function matching(search: string | undefined) {
	if (search === undefined) return undefined;
	const pattern = containing(search);
	return or(ilike(assets.name, pattern), ilike(assets.description, pattern));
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

	async listReady(workspaceId, query, scope, search) {
		const filters = and(eq(assets.workspaceId, workspaceId), eq(assets.status, 'ready'), inScope(scope), matching(search));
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

	async markReady(workspaceId, assetId, ready) {
		const [row] = await db
			.update(assets)
			.set({ ...ready, status: 'ready' })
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
