/**
 * The assets logic for an already authorized workspace. Uploads happen in
 * two steps, and the file never goes through the server:
 *
 * 1. {@link AssetService.createUpload} records a pending asset and returns a
 *    presigned POST restricted to its key, its content type and its size.
 *    The client sends the file straight to the bucket.
 * 2. {@link AssetService.confirmUpload} checks the object is in the bucket
 *    with the declared type and within the limit, reads its real size in
 *    pixels, stores its small preview and marks the asset ready.
 *
 * Images can also be uploaded from a public URL: the server downloads them
 * ({@link AssetService.download}) and stores them ({@link AssetService.importImage}).
 * Sizes in pixels always come from the image itself, never from the client.
 *
 * Objects are public: email clients load them without credentials.
 *
 * @module
 */

import type { AuditActor, AuditEventInput } from '@templr/audit/events';
import { type PageQuery, pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import { type AssetsResult, attempt, failure, success } from '../errors';
import { type InspectedImage, inspectImage } from '../images/inspect';
import { createPreview, PREVIEW_CONTENT_TYPE, previewKey } from '../images/preview';
import type { RemoteImage } from '../remote/download';
import type { ObjectStorage, PresignedUpload } from '../storage/storage';
import type { AssetRecord, AssetRepository, AssetScope } from './repository';
import {
	assetKey,
	assetSearchSchema,
	type CreateUploadInput,
	createUploadInputSchema,
	type ImportAssetInput,
	importAssetInputSchema,
	MAX_ASSET_BYTES,
	UPLOAD_EXPIRES_IN_SECONDS,
	type UpdateAssetInput,
	updateAssetInputSchema,
} from './schemas';

/** An uploaded image, with the public URL templates use. */
export interface Asset {
	readonly contentType: string;
	readonly createdAt: Date;
	/** What the image shows, used as its alt text; `null` until someone describes it. */
	readonly description: string | null;
	/** The folder the image is in; `null` at the root of the gallery. */
	readonly folderId: string | null;
	/** The height in pixels, read from the image; `null` for images confirmed before it was read. */
	readonly height: number | null;
	readonly id: string;
	/** The uploaded file's name, e.g. `logo.png`; `null` when it was not sent. */
	readonly name: string | null;
	/** The public URL of a small WebP preview, at most 256 pixels on its longest side; the image's own URL for images uploaded before previews existed. */
	readonly previewUrl: string;
	readonly sizeBytes: number;
	readonly url: string;
	/** The width in pixels, read from the image; `null` for images confirmed before it was read. */
	readonly width: number | null;
	readonly workspaceId: string;
}

/** The small preview of an image, as {@link AssetService.preview} reads it. */
export interface AssetPreview {
	/** The WebP file. */
	readonly body: Uint8Array;
	/** Always `image/webp`. */
	readonly contentType: typeof PREVIEW_CONTENT_TYPE;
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
	/** Downloads an image from a public URL (`downloadImage`); injected for tests. */
	readonly download: (url: string) => Promise<AssetsResult<RemoteImage>>;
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
		previewUrl: storage.publicUrl(record.previewKey ?? record.key),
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

	/** Checks the folder is the root or one of the workspace. */
	const checkFolder = async (workspaceId: string, folderId: string | null | undefined): Promise<AssetsResult<true>> => {
		const folder = await folderExists(workspaceId, folderId);
		if (!folder.ok) return folder;
		return folder.data ? success(true) : folderNotFound();
	};

	/**
	 * Stores the preview of a stored image and marks its record ready with
	 * what was read from the file, recording the upload in the audit log.
	 */
	const finish = async (storage: ObjectStorage, record: AssetRecord, image: InspectedImage, preview: Uint8Array, sizeBytes: number, actor: AuditActor): Promise<AssetsResult<Asset>> => {
		const key = previewKey(record.key);
		const stored = await attempt('storage_error', 'Could not store the preview.', () => storage.put({ body: preview, contentType: PREVIEW_CONTENT_TYPE, key }));
		if (!stored.ok) return stored;
		const ready = await attempt('database_error', 'Could not confirm the image.', () =>
			repository.markReady(record.workspaceId, record.id, { height: image.height, previewKey: key, sizeBytes, width: image.width })
		);
		if (!ready.ok) return ready;
		if (!ready.data) return notFound();
		await deps.record({
			action: 'asset.uploaded',
			actor,
			metadata: { contentType: ready.data.contentType, sizeBytes, ...nameDetail(ready.data) },
			resourceId: record.id,
			workspaceId: record.workspaceId,
		});
		return success(toAsset(storage, ready.data));
	};

	return {
		/**
		 * Records a pending image and signs its upload.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param input - The image's content type and size, and optionally its file name and folder.
		 */
		async createUpload(workspaceId: string, input: CreateUploadInput): Promise<AssetsResult<AssetUpload>> {
			const parsed = createUploadInputSchema.safeParse(input);
			if (!parsed.success) return failure('invalid_input', z.prettifyError(parsed.error));
			const storage = deps.storage();
			if (!storage.ok) return storage;
			const folder = await checkFolder(workspaceId, parsed.data.folderId);
			if (!folder.ok) return folder;

			const { contentType, folderId, name, sizeBytes } = parsed.data;
			const key = assetKey(workspaceId, contentType);
			const record = await attempt('database_error', 'Could not record the image.', () =>
				repository.insert({ contentType, folderId: folderId ?? null, key, name: name ?? null, sizeBytes, workspaceId })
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
		 * Confirms an upload: the object must be in the bucket within the limit
		 * and be an image of the declared type. Its size in pixels is read from
		 * the file and its preview is stored next to it; a file that is not such
		 * an image is deleted. Confirming twice is harmless.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param assetId - The asset from {@link createUpload}.
		 * @param actor - Who uploaded it, for the audit log.
		 */
		async confirmUpload(workspaceId: string, assetId: string, actor: AuditActor): Promise<AssetsResult<Asset>> {
			if (!idSchema.safeParse(assetId).success) return notFound();
			const storage = deps.storage();
			if (!storage.ok) return storage;
			const bucket = storage.data;

			const record = await attempt('database_error', 'Could not read the image.', () => repository.find(workspaceId, assetId));
			if (!record.ok) return record;
			if (!record.data) return notFound();
			if (record.data.status === 'ready') return success(toAsset(bucket, record.data));

			const key = record.data.key;
			const object = await attempt('storage_error', 'Could not check the upload.', () => bucket.head(key));
			if (!object.ok) return object;
			if (!object.data) return failure('upload_missing', 'The image has not been uploaded yet.');
			const discard = async (message: string) => {
				await attempt('storage_error', 'Could not delete the image.', () => bucket.delete(key));
				return failure('invalid_input', message);
			};
			// Should not happen with the signed policy; remove anything that slipped through.
			if (object.data.contentType !== record.data.contentType || object.data.sizeBytes > MAX_ASSET_BYTES) return await discard('The uploaded file does not match the declared image.');

			const file = await attempt('storage_error', 'Could not read the upload.', () => bucket.get(key));
			if (!file.ok) return file;
			if (!file.data) return failure('upload_missing', 'The image has not been uploaded yet.');
			const image = inspectImage(file.data.body);
			if (!image.ok) return await discard(image.error.message);
			if (image.data.contentType !== record.data.contentType) return await discard('The uploaded file does not match the declared image.');
			const preview = await createPreview(file.data.body);
			if (!preview.ok) return await discard(preview.error.message);

			return await finish(bucket, record.data, image.data, preview.data, file.data.body.byteLength, actor);
		},

		/**
		 * Downloads an image from a public URL, refusing private addresses,
		 * other schemes and ports, and files over the limit. Nothing is stored:
		 * pass the result to {@link importImage}.
		 *
		 * @param url - The URL, as the client sent it.
		 */
		async download(url: string): Promise<AssetsResult<RemoteImage>> {
			return await deps.download(url);
		},

		/**
		 * Stores an image downloaded with {@link download} as a ready asset: its
		 * type and size in pixels are read from the bytes, and its preview is
		 * stored next to it.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param image - The downloaded image.
		 * @param input - The URL it came from and, optionally, its file name (the URL's by default), folder and description.
		 * @param actor - Who uploaded it, for the audit log.
		 */
		async importImage(workspaceId: string, image: RemoteImage, input: ImportAssetInput, actor: AuditActor): Promise<AssetsResult<Asset>> {
			const parsed = importAssetInputSchema.safeParse(input);
			if (!parsed.success) return failure('invalid_input', z.prettifyError(parsed.error));
			if (image.bytes.byteLength > MAX_ASSET_BYTES) return failure('invalid_input', `The image must be at most ${MAX_ASSET_BYTES / 1024 / 1024} MiB.`);
			const storage = deps.storage();
			if (!storage.ok) return storage;
			const bucket = storage.data;
			const folder = await checkFolder(workspaceId, parsed.data.folderId);
			if (!folder.ok) return folder;
			const inspected = inspectImage(image.bytes);
			if (!inspected.ok) return inspected;
			const preview = await createPreview(image.bytes);
			if (!preview.ok) return preview;

			const { contentType } = inspected.data;
			const sizeBytes = image.bytes.byteLength;
			const key = assetKey(workspaceId, contentType);
			const record = await attempt('database_error', 'Could not record the image.', () =>
				repository.insert({
					contentType,
					description: parsed.data.description ?? null,
					folderId: parsed.data.folderId ?? null,
					key,
					name: parsed.data.name ?? image.name,
					sizeBytes,
					workspaceId,
				})
			);
			if (!record.ok) return record;
			const stored = await attempt('storage_error', 'Could not store the image.', () => bucket.put({ body: image.bytes, contentType, key }));
			if (!stored.ok) return stored;
			return await finish(bucket, record.data, inspected.data, preview.data, sizeBytes, actor);
		},

		/**
		 * Lists the workspace's confirmed images, newest first: every image, or
		 * those of one folder, optionally only those whose name or description
		 * contains a text. A folder of another workspace is `not_found`.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param query - The parsed `cursor` and `limit`.
		 * @param scope - Every image (`'all'`, the default) or one folder (`null` for the root).
		 * @param search - A text the name or the description must contain, whatever its case; every image without one.
		 */
		async list(workspaceId: string, query: PageQuery, scope: AssetScope = 'all', search?: string): Promise<AssetsResult<AssetPage>> {
			const storage = deps.storage();
			if (!storage.ok) return storage;
			if (scope !== 'all') {
				const folder = await checkFolder(workspaceId, scope.folderId);
				if (!folder.ok) return folder;
			}
			const parsedSearch = assetSearchSchema.safeParse(search ?? '');
			if (!parsedSearch.success) return failure('invalid_input', z.prettifyError(parsedSearch.error));
			const text = parsedSearch.data;
			const page = await attempt('database_error', 'Could not list the images.', () => repository.listReady(workspaceId, query, scope, text));
			if (!page.ok) return page;
			return success({ ...page.data, items: page.data.items.map(record => toAsset(storage.data, record)) });
		},

		/**
		 * Reads the small WebP preview of a confirmed image, e.g. for an AI
		 * client to look at. Images confirmed before previews existed get one
		 * made from the image, which is not stored.
		 *
		 * @param workspaceId - An authorized workspace.
		 * @param assetId - The image.
		 * @returns The preview, or `not_found` for a pending, missing or malformed image or one of another workspace.
		 */
		async preview(workspaceId: string, assetId: string): Promise<AssetsResult<AssetPreview>> {
			const bucket = deps.storage();
			if (!bucket.ok) return bucket;
			if (!idSchema.safeParse(assetId).success) return notFound();
			const record = await attempt('database_error', 'Could not read the image.', () => repository.find(workspaceId, assetId));
			if (!record.ok) return record;
			if (record.data === null || record.data.status !== 'ready') return notFound();

			const key = record.data.previewKey ?? record.data.key;
			const file = await attempt('storage_error', 'Could not read the image.', () => bucket.data.get(key));
			if (!file.ok) return file;
			if (file.data === null) return notFound();
			if (record.data.previewKey !== null) return success({ body: file.data.body, contentType: PREVIEW_CONTENT_TYPE });

			const preview = await createPreview(file.data.body);
			return preview.ok ? success({ body: preview.data, contentType: PREVIEW_CONTENT_TYPE }) : preview;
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
			const folder = await checkFolder(workspaceId, parsed.data.folderId);
			if (!folder.ok) return folder;

			const { description, folderId } = parsed.data;
			const updated = await attempt('database_error', 'Could not update the image.', () =>
				repository.update(workspaceId, assetId, { ...(description === undefined ? {} : { description }), ...(folderId === undefined ? {} : { folderId }) })
			);
			if (!updated.ok) return updated;
			return updated.data ? success(toAsset(storage.data, updated.data)) : notFound();
		},

		/**
		 * Deletes an image and its preview from the bucket and soft-deletes its record (the row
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

			const bucket = storage.data;
			const keys = [record.data.key, ...(record.data.previewKey === null ? [] : [record.data.previewKey])];
			const deleted = await attempt('storage_error', 'Could not delete the image.', () => Promise.all(keys.map(key => bucket.delete(key))));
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
