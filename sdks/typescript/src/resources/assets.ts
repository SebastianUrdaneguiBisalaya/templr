/**
 * The `assets` resource: upload, list and delete the images used by templates.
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

	/** Lists the confirmed images, newest first. Requires a `read` or `write` API key. */
	list(options: ListOptions = {}): Promise<Page<Asset>> {
		return this.#transport.send({ method: 'GET', path: '/api/v1/assets', query: { cursor: options.cursor, limit: options.limit } }, assetPage);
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
