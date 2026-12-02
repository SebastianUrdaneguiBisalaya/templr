/**
 * The instance's bucket, created on first use from the environment.
 *
 * @module
 */

import { type AssetsResult, success } from '../errors';
import { readStorageConfig } from './env';
import { createS3Storage, type ObjectStorage } from './storage';

let storage: AssetsResult<ObjectStorage> | undefined;

/** Creates the S3 client on first use from the environment, so importing a module never fails. */
export function configuredStorage(): AssetsResult<ObjectStorage> {
	if (storage === undefined) {
		const config = readStorageConfig();
		storage = config.ok ? success(createS3Storage(config.data)) : config;
	}
	return storage;
}
