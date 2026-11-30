/**
 * The `assets` resource: upload, list and delete the images used by templates.
 *
 * @module
 */

import { type Asset, type AssetUpload, assetSchema, assetUploadSchema, type Deleted, deletedSchema, type ImageContentType, type Page, pageSchema } from '../schemas.js';
import { pathId, type Transport } from '../transport.js';
import type { ListOptions } from './templates.js';

/** Options of {@link Assets.createUpload}. */
export interface CreateUploadOptions {
	/** The image type. */
	readonly contentType: ImageContentType;
	/** The exact size of the file, in bytes (at most 5 MiB). */
	readonly sizeBytes: number;
}

const assetPage = pageSchema(assetSchema);

/**
 * Images of the workspace.
 *
 * Uploading takes three steps: {@link Assets.createUpload}, sending the file to
 * the returned presigned URL, then {@link Assets.confirm}.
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
	 * Starts an image upload. Requires a `write` API key.
	 *
	 * Send `upload.fields`, then the file as the last field, as
	 * `multipart/form-data` to `upload.url` before `expiresAt`; then call
	 * {@link Assets.confirm}.
	 */
	createUpload(options: CreateUploadOptions): Promise<AssetUpload> {
		return this.#transport.send({ body: { contentType: options.contentType, sizeBytes: options.sizeBytes }, method: 'POST', path: '/api/v1/assets' }, assetUploadSchema);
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
