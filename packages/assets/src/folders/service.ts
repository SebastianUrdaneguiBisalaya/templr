/**
 * The asset folders logic for an already authorized workspace. Folders are
 * one level deep and group the images of the gallery, so a user (or the AI
 * through the MCP) can work with the images of one folder. Deleting a
 * folder deletes its images too. Creating, renaming and deleting a folder
 * are recorded in the audit log.
 *
 * @module
 */

import type { AuditActor, AuditEventInput } from '@templr/audit/events';
import { z } from 'zod';
import type { AssetRecord } from '../assets/repository';
import { type AssetsResult, attempt, failure, success } from '../errors';
import type { ObjectStorage } from '../storage/storage';
import type { AssetFolderRecord, AssetFolderRepository } from './repository';
import { type FolderInput, folderInputSchema } from './schemas';

/** A folder of images. */
export interface AssetFolder {
	/** How many uploaded images it holds. */
	readonly assetCount: number;
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	readonly updatedAt: Date;
	readonly workspaceId: string;
}

/** A deleted folder and how many images were deleted with it. */
export interface DeletedAssetFolder {
	readonly deletedAssets: number;
	readonly id: string;
}

/** What the service depends on. */
export interface AssetFolderServiceDeps {
	/** Records audit events (`recordAuditEvent`); never fails. */
	readonly record: (event: AuditEventInput) => Promise<void>;
	/** The folder records. */
	readonly repository: AssetFolderRepository;
	/** The bucket, or why it is not available. */
	readonly storage: () => AssetsResult<ObjectStorage>;
}

const idSchema = z.uuid();
const notFound = () => failure('not_found', 'Folder not found.');
const nameTaken = () => failure('conflict', 'A folder with this name already exists.');

const toFolder = (record: AssetFolderRecord): AssetFolder => ({
	assetCount: record.assetCount,
	createdAt: record.createdAt,
	id: record.id,
	name: record.name,
	updatedAt: record.updatedAt,
	workspaceId: record.workspaceId,
});

/** The file name of an asset as an audit detail, left out when it has none. */
function nameDetail(record: AssetRecord): { readonly name?: string } {
	return record.name === null ? {} : { name: record.name };
}

/**
 * Creates the asset folders service.
 *
 * @param deps - The folder records, the bucket and the audit log.
 */
export function assetFolderService(deps: AssetFolderServiceDeps) {
	const { repository } = deps;

	/** Parses a folder name and checks no other folder of the workspace has it. */
	const freeName = async (workspaceId: string, input: FolderInput, exceptId?: string): Promise<AssetsResult<string>> => {
		const parsed = folderInputSchema.safeParse(input);
		if (!parsed.success) return failure('invalid_input', z.prettifyError(parsed.error));
		const name = parsed.data.name;
		const taken = await attempt('database_error', 'Could not check the folder name.', () => repository.nameTaken(workspaceId, name, exceptId));
		if (!taken.ok) return taken;
		return taken.data ? nameTaken() : success(name);
	};

	return {
		/**
		 * Creates a folder.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param input - The folder's name.
		 * @param actor - Who created it, for the audit log.
		 */
		async create(workspaceId: string, input: FolderInput, actor: AuditActor): Promise<AssetsResult<AssetFolder>> {
			const name = await freeName(workspaceId, input);
			if (!name.ok) return name;
			const created = await attempt('database_error', 'Could not create the folder.', () => repository.insert(workspaceId, name.data));
			if (!created.ok) return created;
			await deps.record({ action: 'asset_folder.created', actor, metadata: { name: created.data.name }, resourceId: created.data.id, workspaceId });
			return success(toFolder(created.data));
		},

		/**
		 * Lists the workspace's folders by name, with how many images each holds.
		 *
		 * @param workspaceId - An authorized workspace.
		 */
		async list(workspaceId: string): Promise<AssetsResult<readonly AssetFolder[]>> {
			const folders = await attempt('database_error', 'Could not list the folders.', () => repository.list(workspaceId));
			return folders.ok ? success(folders.data.map(toFolder)) : folders;
		},

		/**
		 * Reads a folder.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param folderId - The folder.
		 */
		async get(workspaceId: string, folderId: string): Promise<AssetsResult<AssetFolder>> {
			if (!idSchema.safeParse(folderId).success) return notFound();
			const folder = await attempt('database_error', 'Could not read the folder.', () => repository.find(workspaceId, folderId));
			if (!folder.ok) return folder;
			return folder.data ? success(toFolder(folder.data)) : notFound();
		},

		/**
		 * Renames a folder.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param folderId - The folder.
		 * @param input - The new name.
		 * @param actor - Who renamed it, for the audit log; nothing is recorded when the name stays the same.
		 */
		async rename(workspaceId: string, folderId: string, input: FolderInput, actor: AuditActor): Promise<AssetsResult<AssetFolder>> {
			if (!idSchema.safeParse(folderId).success) return notFound();
			const previous = await attempt('database_error', 'Could not read the folder.', () => repository.find(workspaceId, folderId));
			if (!previous.ok) return previous;
			if (!previous.data) return notFound();
			const name = await freeName(workspaceId, input, folderId);
			if (!name.ok) return name;
			const renamed = await attempt('database_error', 'Could not rename the folder.', () => repository.rename(workspaceId, folderId, name.data));
			if (!renamed.ok) return renamed;
			if (!renamed.data) return notFound();
			if (renamed.data.name !== previous.data.name) {
				await deps.record({ action: 'asset_folder.renamed', actor, metadata: { name: renamed.data.name, previousName: previous.data.name }, resourceId: folderId, workspaceId });
			}
			return success(toFolder(renamed.data));
		},

		/**
		 * Deletes a folder and every image in it: the files leave the bucket and
		 * the records are soft-deleted with the folder. Templates that use those
		 * images will show broken images.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param folderId - The folder.
		 * @param actor - Who deleted it, for the audit log.
		 */
		async remove(workspaceId: string, folderId: string, actor: AuditActor): Promise<AssetsResult<DeletedAssetFolder>> {
			if (!idSchema.safeParse(folderId).success) return notFound();
			const storage = deps.storage();
			if (!storage.ok) return storage;

			const folder = await attempt('database_error', 'Could not read the folder.', () => repository.find(workspaceId, folderId));
			if (!folder.ok) return folder;
			if (!folder.data) return notFound();
			const images = await attempt('database_error', 'Could not read the images of the folder.', () => repository.assetsIn(workspaceId, folderId));
			if (!images.ok) return images;

			// Files first: if the bucket fails, nothing is deleted from the database and the user can try again.
			const bucket = storage.data;
			const keys = images.data.flatMap(image => (image.previewKey === null ? [image.key] : [image.key, image.previewKey]));
			const files = await attempt('storage_error', 'Could not delete the images.', () => Promise.all(keys.map(key => bucket.delete(key))));
			if (!files.ok) return files;
			const removed = await attempt('database_error', 'Could not delete the folder.', () => repository.remove(workspaceId, folderId));
			if (!removed.ok) return removed;
			if (!removed.data) return notFound();

			const ready = images.data.filter(image => image.status === 'ready');
			for (const image of ready) await deps.record({ action: 'asset.deleted', actor, metadata: nameDetail(image), resourceId: image.id, workspaceId });
			await deps.record({ action: 'asset_folder.deleted', actor, metadata: { deletedImages: ready.length, name: folder.data.name }, resourceId: folderId, workspaceId });
			return success({ deletedAssets: ready.length, id: folderId });
		},
	};
}

/** The asset folders service. */
export type AssetFolderService = ReturnType<typeof assetFolderService>;
