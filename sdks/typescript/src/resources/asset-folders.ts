/**
 * The `assetFolders` resource: the folders that group the images of the workspace.
 *
 * @module
 */

import { type AssetFolder, assetFolderListSchema } from '../schemas.js';
import type { Transport } from '../transport.js';

/** Folders of images of the workspace. */
export class AssetFolders {
	readonly #transport: Transport;

	/** @internal */
	constructor(transport: Transport) {
		this.#transport = transport;
	}

	/** Lists every folder by name, with how many images each holds. Requires a `read` or `write` API key. */
	async list(): Promise<readonly AssetFolder[]> {
		const list = await this.#transport.send({ method: 'GET', path: '/api/v1/asset-folders' }, assetFolderListSchema);
		return list.items;
	}
}
