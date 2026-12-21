/**
 * Where asset folders are stored, behind an interface so the folders logic
 * can be tested without a database. Every query is filtered by workspace.
 *
 * @module
 */

import { db } from '@templr/database';
import { assetFolders, assets } from '@templr/database/schema';
import { and, asc, count, eq, ne, sql } from 'drizzle-orm';
import type { AssetRecord } from '../assets/repository';

/** A folder record, with the number of ready images in it. */
export interface AssetFolderRecord {
	readonly assetCount: number;
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	readonly updatedAt: Date;
	readonly workspaceId: string;
}

/** The folder record operations. Methods throw on database failures. */
export interface AssetFolderRepository {
	/** Every asset of a folder of the workspace, pending ones included. */
	assetsIn(workspaceId: string, folderId: string): Promise<readonly AssetRecord[]>;
	/** Reads a folder of the workspace, or `null`. */
	find(workspaceId: string, folderId: string): Promise<AssetFolderRecord | null>;
	/** Records a folder. */
	insert(workspaceId: string, name: string): Promise<AssetFolderRecord>;
	/** Lists the workspace's folders by name. */
	list(workspaceId: string): Promise<readonly AssetFolderRecord[]>;
	/** Whether another folder of the workspace has the name, whatever its case. */
	nameTaken(workspaceId: string, name: string, exceptId?: string): Promise<boolean>;
	/** Deletes a folder of the workspace with its asset records; `false` when there was none. */
	remove(workspaceId: string, folderId: string): Promise<boolean>;
	/** Renames a folder of the workspace; `null` when there was none. */
	rename(workspaceId: string, folderId: string, name: string): Promise<AssetFolderRecord | null>;
}

/**
 * The ready images of each folder, counted in the select. Drizzle leaves the
 * table off the columns of a single-table select (`"folder_id" = "id"`), so
 * inside the subquery `id` would be the image's own and nothing would match.
 * The names are written out: the image is aliased and the folder qualified.
 */
const assetCount = sql<number>`(SELECT count(*) FROM ${assets} AS counted WHERE counted.folder_id = ${assetFolders}.id AND counted.status = 'ready')`.mapWith(Number);

const columns = {
	assetCount,
	createdAt: assetFolders.createdAt,
	id: assetFolders.id,
	name: assetFolders.name,
	updatedAt: assetFolders.updatedAt,
	workspaceId: assetFolders.workspaceId,
};

const owned = (workspaceId: string, folderId: string) => and(eq(assetFolders.workspaceId, workspaceId), eq(assetFolders.id, folderId));

/** The PostgreSQL folder repository. */
export const databaseAssetFolderRepository: AssetFolderRepository = {
	async assetsIn(workspaceId, folderId) {
		return await db
			.select({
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
			})
			.from(assets)
			.where(and(eq(assets.workspaceId, workspaceId), eq(assets.folderId, folderId)));
	},

	async find(workspaceId, folderId) {
		const [row] = await db.select(columns).from(assetFolders).where(owned(workspaceId, folderId)).limit(1);
		return row ?? null;
	},

	async insert(workspaceId, name) {
		const [row] = await db.insert(assetFolders).values({ name, workspaceId }).returning({ id: assetFolders.id });
		if (!row) throw new Error('The folder was not inserted.');
		const folder = await databaseAssetFolderRepository.find(workspaceId, row.id);
		if (!folder) throw new Error('The folder was not inserted.');
		return folder;
	},

	async list(workspaceId) {
		return await db
			.select(columns)
			.from(assetFolders)
			.where(eq(assetFolders.workspaceId, workspaceId))
			.orderBy(asc(sql`lower(${assetFolders.name})`), asc(assetFolders.id));
	},

	async nameTaken(workspaceId, name, exceptId) {
		const [row] = await db
			.select({ total: count() })
			.from(assetFolders)
			.where(and(eq(assetFolders.workspaceId, workspaceId), sql`lower(${assetFolders.name}) = lower(${name})`, exceptId ? ne(assetFolders.id, exceptId) : undefined));
		return (row?.total ?? 0) > 0;
	},

	async remove(workspaceId, folderId) {
		return await db.transaction(async tx => {
			await tx.delete(assets).where(and(eq(assets.workspaceId, workspaceId), eq(assets.folderId, folderId)));
			const deleted = await tx.delete(assetFolders).where(owned(workspaceId, folderId)).returning({ id: assetFolders.id });
			return deleted.length > 0;
		});
	},

	async rename(workspaceId, folderId, name) {
		const [row] = await db.update(assetFolders).set({ name }).where(owned(workspaceId, folderId)).returning({ id: assetFolders.id });
		return row ? await databaseAssetFolderRepository.find(workspaceId, row.id) : null;
	},
};
