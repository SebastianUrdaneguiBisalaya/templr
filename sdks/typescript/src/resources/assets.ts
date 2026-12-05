/**
 * The `assets` resource: upload, list, search, describe, move and delete the
 * images used by templates.
 *
 * @module
 */

import { type Asset, type AssetUpload, assetSchema, assetUploadSchema, type Deleted, deletedSchema, type ImageContentType, type Page, pageSchema } from '../schemas.js';
import { pathId, type Transport } from '../transport.js';
import type { ListOptions } from './templates.js';

/** Options of {@link Assets.upload}. */
export interface UploadOptions {
	/** The image type. */
	readonly contentType: ImageContentType;
	/** The file name shown in the audit log, e.g. `logo.png`. Defaults to the name of a `File`. */
	readonly name?: string;
}

/** Options of {@link Assets.createUpload}. */
export interface CreateUploadOptions {
	/** The image type. */
	readonly contentType: ImageContentType;
	/** The file name shown in the audit log, e.g. `logo.png` (at most 255 characters). */
	readonly name?: string;
	/** The exact size of the file, in bytes (at most 5 MiB). */
	readonly sizeBytes: number;
}

/** Options of {@link Assets.list}. */
export interface ListAssetsOptions extends ListOptions {
	/** Only the images of this folder: its id, or `root` for the images outside every folder. Every image when omitted. */
	readonly folder?: string;
	/** Only the images whose file name or description contains this text, whatever its case (at most 100 characters). */
	readonly search?: string;
}

/** Options of {@link Assets.importFromUrl}. */
export interface ImportAssetOptions {
	/** What the image shows, used as its alt text (at most 500 characters). */
	readonly description?: string;
	/** The folder to store it in; the root when omitted. */
	readonly folderId?: string;
	/** The file name (at most 255 characters). Defaults to the last segment of the URL's path. */
	readonly name?: string;
}

/** The changes of {@link Assets.update}; give `description`, `folderId` or both. */
export interface UpdateAssetOptions {
	/** What the image shows, used as its alt text; `null` or an empty text clears it. */
	readonly description?: string | null;
	/** The folder to move it to; `null` moves it to the root. */
	readonly folderId?: string | null;
}

const assetPage = pageSchema(assetSchema);

/**
 * Images of the workspace.
 *
 * {@link Assets.upload} uploads an image in one call. It takes three steps,
 * which can also be run one by one: {@link Assets.createUpload}, sending the
 * file to the returned presigned URL, then {@link Assets.confirm}.
 */
export class Assets {
	readonly #transport: Transport;

	/** @internal */
	constructor(transport: Transport) {
		this.#transport = transport;
	}

	/**
	 * Lists the confirmed images, newest first: every image, those of one
	 * `folder`, and only those matching `search`. Requires a `read` or `write` API key.
	 *
	 * @throws NotFoundError when the folder does not exist.
	 */
	list(options: ListAssetsOptions = {}): Promise<Page<Asset>> {
		return this.#transport.send({ method: 'GET', path: '/api/v1/assets', query: { cursor: options.cursor, folder: options.folder, limit: options.limit, search: options.search } }, assetPage);
	}

	/**
	 * Uploads an image from a public URL: the server downloads it (PNG, JPEG,
	 * GIF or WebP, at most 5 MiB) and stores it with its size in pixels and a
	 * preview. Requires a `write` API key.
	 *
	 * @param url - The public `http` or `https` URL of the image.
	 * @throws BadRequestError when the URL is refused (e.g. a private address) or is not such an image.
	 * @throws NotFoundError when the folder does not exist.
	 */
	importFromUrl(url: string, options: ImportAssetOptions = {}): Promise<Asset> {
		const { description, folderId, name } = options;
		return this.#transport.send(
			{
				body: { url, ...(description === undefined ? {} : { description }), ...(folderId === undefined ? {} : { folderId }), ...(name === undefined ? {} : { name }) },
				method: 'POST',
				path: '/api/v1/assets/import',
			},
			assetSchema
		);
	}

	/**
	 * Changes the description of an image, moves it to another folder, or both. Requires a `write` API key.
	 *
	 * @throws NotFoundError when the image or the folder does not exist.
	 */
	update(assetId: string, changes: UpdateAssetOptions): Promise<Asset> {
		const { description, folderId } = changes;
		return this.#transport.send(
			{
				body: { ...(description === undefined ? {} : { description }), ...(folderId === undefined ? {} : { folderId }) },
				method: 'PATCH',
				path: `/api/v1/assets/${pathId(assetId)}`,
			},
			assetSchema
		);
	}

	/**
	 * Uploads an image: starts the upload, sends the file to the storage bucket
	 * and confirms it. Requires a `write` API key.
	 *
	 * @param file - The image, at most 5 MiB.
	 * @returns The confirmed image, with its public URL.
	 * @throws PayloadTooLargeError when the file is larger than 5 MiB.
	 * @throws UploadError when the storage bucket rejects the file.
	 */
	async upload(file: Blob | Uint8Array<ArrayBuffer>, options: UploadOptions): Promise<Asset> {
		const sizeBytes = file instanceof Blob ? file.size : file.byteLength;
		const name = options.name ?? (file instanceof File ? file.name : undefined);
		const upload = await this.createUpload({ contentType: options.contentType, sizeBytes, ...(name === undefined ? {} : { name }) });
		await this.#transport.upload({ contentType: options.contentType, fields: upload.upload.fields, file, url: upload.upload.url });
		return this.confirm(upload.assetId);
	}

	/**
	 * Starts an image upload. Requires a `write` API key.
	 *
	 * Send `upload.fields`, then the file as the last field, as
	 * `multipart/form-data` to `upload.url` before `expiresAt`; then call
	 * {@link Assets.confirm}.
	 */
	createUpload(options: CreateUploadOptions): Promise<AssetUpload> {
		return this.#transport.send(
			{ body: { contentType: options.contentType, sizeBytes: options.sizeBytes, ...(options.name === undefined ? {} : { name: options.name }) }, method: 'POST', path: '/api/v1/assets' },
			assetUploadSchema
		);
	}

	/**
	 * Confirms an upload once the file is uploaded. Confirming twice is harmless. Requires a `write` API key.
	 *
	 * @throws ConflictError when the file is not uploaded yet (`upload_missing`).
	 * @throws NotFoundError when the upload does not exist.
	 */
	confirm(assetId: string): Promise<Asset> {
		return this.#transport.send({ method: 'POST', path: `/api/v1/assets/${pathId(assetId)}/confirm` }, assetSchema);
	}

	/**
	 * Deletes an image. Templates that use it will show a broken image. Requires a `write` API key.
	 *
	 * @throws NotFoundError when the image does not exist.
	 */
	delete(assetId: string): Promise<Deleted> {
		return this.#transport.send({ method: 'DELETE', path: `/api/v1/assets/${pathId(assetId)}` }, deletedSchema);
	}
}
