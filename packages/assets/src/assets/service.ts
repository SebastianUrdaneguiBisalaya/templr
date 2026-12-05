/**
 * The assets logic for an already authorized workspace. Uploads happen in
 * two steps, and the file never goes through the server:
 *
 * 1. {@link AssetService.createUpload} records a pending asset and returns a
 *    presigned POST restricted to its key, its content type and its size.
 *    The client sends the file straight to the bucket.
 * 2. {@link AssetService.confirmUpload} checks the object is in the bucket
 *    with the declared type and within the limit, and marks the asset ready.
 *
 * Objects are public: email clients load them without credentials.
 *
 * @module
 */

import type { AuditActor, AuditEventInput } from '@templr/audit/events';
import { type PageQuery, pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import { type AssetsResult, attempt, failure, success } from '../errors';
import type { ObjectStorage, PresignedUpload } from '../storage/storage';
import type { AssetRecord, AssetRepository, AssetScope } from './repository';
import { assetKey, type CreateUploadInput, createUploadInputSchema, MAX_ASSET_BYTES, UPLOAD_EXPIRES_IN_SECONDS, type UpdateAssetInput, updateAssetInputSchema } from './schemas';

/** An uploaded image, with the public URL templates use. */
export interface Asset {
	readonly contentType: string;
	readonly createdAt: Date;
	/** What the image shows, used as its alt text; `null` until someone describes it. */
	readonly description: string | null;
	/** The folder the image is in; `null` at the root of the gallery. */
	readonly folderId: string | null;
	/** The height in pixels; `null` when it is not known. */
	readonly height: number | null;
	readonly id: string;
	/** The uploaded file's name, e.g. `logo.png`; `null` when it was not sent. */
	readonly name: string | null;
	readonly sizeBytes: number;
	readonly url: string;
	/** The width in pixels; `null` when it is not known. */
	readonly width: number | null;
	readonly workspaceId: string;
}

/** A pending upload: send `fields` and then the file as `multipart/form-data` to `upload.url`. */
export interface AssetUpload {
	readonly assetId: string;
	/** When the upload URL stops working. */
	readonly expiresAt: Date;
	readonly upload: PresignedUpload;
	/** Where the image will be served once confirmed. */
	readonly url: string;
}

/** A page of assets. */
export interface AssetPage {
	readonly items: readonly Asset[];
	readonly nextCursor: string | null;
	readonly total: number;
}

/** The `cursor` and `limit` of an asset list. */
export const assetListQuerySchema = pageQuerySchema;

/** What the service depends on. */
export interface AssetServiceDeps {
	/** The current time; injected for tests. */
	readonly now?: () => Date;
	/** Records audit events (`recordAuditEvent`); never fails. */
	readonly record: (event: AuditEventInput) => Promise<void>;
	/** The asset records. */
	readonly repository: AssetRepository;
	/** The bucket, or why it is not available. */
	readonly storage: () => AssetsResult<ObjectStorage>;
}

const idSchema = z.uuid();

/** The file name of an asset as an audit detail, left out when it has none. */
function nameDetail(record: AssetRecord): { readonly name?: string } {
	return record.name === null ? {} : { name: record.name };
}
const notFound = () => failure('not_found', 'Asset not found.');
const folderNotFound = () => failure('not_found', 'Folder not found.');

/**
 * Creates the assets service.
 *
 * @param deps - The bucket, the records and the clock.
 */
export function assetService(deps: AssetServiceDeps) {
	const { repository } = deps;
	const now = deps.now ?? (() => new Date());

	const toAsset = (storage: ObjectStorage, record: AssetRecord): Asset => ({
		contentType: record.contentType,
		createdAt: record.createdAt,
		description: record.description,
		folderId: record.folderId,
		height: record.height,
		id: record.id,
		name: record.name,
		sizeBytes: record.sizeBytes,
		url: storage.publicUrl(record.key),
		width: record.width,
		workspaceId: record.workspaceId,
	});

	/** Whether the workspace has the folder; `true` for the root (`null` or no folder), `false` for a malformed id. */
	const folderExists = async (workspaceId: string, folderId: string | null | undefined): Promise<AssetsResult<boolean>> => {
		if (folderId === null || folderId === undefined) return success(true);
		if (!idSchema.safeParse(folderId).success) return success(false);
		return await attempt('database_error', 'Could not read the folder.', () => repository.hasFolder(workspaceId, folderId));
	};

	return {
		/**
		 * Records a pending image and signs its upload.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param input - The image's content type and size, and optionally its file name, folder and size in pixels.
		 */
		async createUpload(workspaceId: string, input: CreateUploadInput): Promise<AssetsResult<AssetUpload>> {
			const parsed = createUploadInputSchema.safeParse(input);
			if (!parsed.success) return failure('invalid_input', z.prettifyError(parsed.error));
			const storage = deps.storage();
			if (!storage.ok) return storage;
			const folder = await folderExists(workspaceId, parsed.data.folderId);
			if (!folder.ok) return folder;
			if (!folder.data) return folderNotFound();

			const { contentType, folderId, height, name, sizeBytes, width } = parsed.data;
			const key = assetKey(workspaceId, contentType);
			const record = await attempt('database_error', 'Could not record the image.', () =>
				repository.insert({ contentType, folderId: folderId ?? null, height: height ?? null, key, name: name ?? null, sizeBytes, width: width ?? null, workspaceId })
			);
			if (!record.ok) return record;

			const upload = await attempt('storage_error', 'Could not prepare the upload.', () =>
				storage.data.presignUpload({ contentType: parsed.data.contentType, expiresInSeconds: UPLOAD_EXPIRES_IN_SECONDS, key, maxBytes: parsed.data.sizeBytes })
			);
			if (!upload.ok) return upload;

			return success({
				assetId: record.data.id,
				expiresAt: new Date(now().getTime() + UPLOAD_EXPIRES_IN_SECONDS * 1000),
				upload: upload.data,
				url: storage.data.publicUrl(key),
			});
		},

		/**
		 * Confirms an upload: the object must be in the bucket with the
		 * declared type and within the limit. Confirming twice is harmless.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param assetId - The asset from {@link createUpload}.
		 * @param actor - Who uploaded it, for the audit log.
		 */
		async confirmUpload(workspaceId: string, assetId: string, actor: AuditActor): Promise<AssetsResult<Asset>> {
			if (!idSchema.safeParse(assetId).success) return notFound();
			const storage = deps.storage();
			if (!storage.ok) return storage;

			const record = await attempt('database_error', 'Could not read the image.', () => repository.find(workspaceId, assetId));
			if (!record.ok) return record;
			if (!record.data) return notFound();
			if (record.data.status === 'ready') return success(toAsset(storage.data, record.data));

			const key = record.data.key;
			const object = await attempt('storage_error', 'Could not check the upload.', () => storage.data.head(key));
			if (!object.ok) return object;
			if (!object.data) return failure('upload_missing', 'The image has not been uploaded yet.');
			if (object.data.contentType !== record.data.contentType || object.data.sizeBytes > MAX_ASSET_BYTES) {
				// Should not happen with the signed policy; remove anything that slipped through.
				await attempt('storage_error', 'Could not delete the image.', () => storage.data.delete(key));
				return failure('invalid_input', 'The uploaded file does not match the declared image.');
			}

			const sizeBytes = object.data.sizeBytes;
			const ready = await attempt('database_error', 'Could not confirm the image.', () => repository.markReady(workspaceId, assetId, sizeBytes));
			if (!ready.ok) return ready;
			if (!ready.data) return notFound();
			await deps.record({ action: 'asset.uploaded', actor, metadata: { contentType: ready.data.contentType, sizeBytes, ...nameDetail(ready.data) }, resourceId: assetId, workspaceId });
			return success(toAsset(storage.data, ready.data));
		},

		/**
		 * Lists the workspace's confirmed images, newest first: every image, or
		 * those of one folder. A folder of another workspace is `not_found`.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param query - The parsed `cursor` and `limit`.
		 * @param scope - Every image (`'all'`, the default) or one folder (`null` for the root).
		 */
		async list(workspaceId: string, query: PageQuery, scope: AssetScope = 'all'): Promise<AssetsResult<AssetPage>> {
			const storage = deps.storage();
			if (!storage.ok) return storage;
			if (scope !== 'all') {
				const folder = await folderExists(workspaceId, scope.folderId);
				if (!folder.ok) return folder;
				if (!folder.data) return folderNotFound();
			}
			const page = await attempt('database_error', 'Could not list the images.', () => repository.listReady(workspaceId, query, scope));
			if (!page.ok) return page;
			return success({ ...page.data, items: page.data.items.map(record => toAsset(storage.data, record)) });
		},

		/**
		 * Changes the description of an image, moves it to another folder, or both.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param assetId - The asset.
		 * @param input - The new description and folder; a missing field is kept.
		 */
		async update(workspaceId: string, assetId: string, input: UpdateAssetInput): Promise<AssetsResult<Asset>> {
			const parsed = updateAssetInputSchema.safeParse(input);
			if (!parsed.success) return failure('invalid_input', z.prettifyError(parsed.error));
			if (!idSchema.safeParse(assetId).success) return notFound();
			const storage = deps.storage();
			if (!storage.ok) return storage;
			const folder = await folderExists(workspaceId, parsed.data.folderId);
			if (!folder.ok) return folder;
			if (!folder.data) return folderNotFound();

			const { description, folderId } = parsed.data;
			const updated = await attempt('database_error', 'Could not update the image.', () =>
				repository.update(workspaceId, assetId, { ...(description === undefined ? {} : { description }), ...(folderId === undefined ? {} : { folderId }) })
			);
			if (!updated.ok) return updated;
			return updated.data ? success(toAsset(storage.data, updated.data)) : notFound();
		},

		/**
		 * Deletes an image from the bucket and soft-deletes its record (the row
		 * is kept, and no query returns it again). Templates that use it will
		 * show a broken image.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param assetId - The asset.
		 * @param actor - Who deleted it, for the audit log.
		 */
		async remove(workspaceId: string, assetId: string, actor: AuditActor): Promise<AssetsResult<{ readonly id: string }>> {
			if (!idSchema.safeParse(assetId).success) return notFound();
			const storage = deps.storage();
			if (!storage.ok) return storage;

			const record = await attempt('database_error', 'Could not read the image.', () => repository.find(workspaceId, assetId));
			if (!record.ok) return record;
			if (!record.data) return notFound();

			const key = record.data.key;
			const deleted = await attempt('storage_error', 'Could not delete the image.', () => storage.data.delete(key));
			if (!deleted.ok) return deleted;
			const removed = await attempt('database_error', 'Could not delete the image.', () => repository.remove(workspaceId, assetId));
			if (!removed.ok) return removed;
			if (!removed.data) return notFound();
			await deps.record({ action: 'asset.deleted', actor, metadata: nameDetail(record.data), resourceId: assetId, workspaceId });
			return success({ id: assetId });
		},
	};
}

/** The assets service. */
export type AssetService = ReturnType<typeof assetService>;
