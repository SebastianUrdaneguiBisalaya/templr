/**
 * The image operations wired to the request: the user from the Better Auth
 * session and the page refresh of `next/cache`. Server only: used by the
 * Server Actions (`actions.ts`) and by Server Components to list images.
 *
 * @module
 */

import { assetOperations } from '@templr/api';
import { confirmAssetUpload, createAssetFolder, createAssetUpload, deleteAsset, deleteAssetFolder, getAssetFolder, listAssetFolders, listAssets, renameAssetFolder, updateAsset } from '@templr/assets';
import { configuredQuotas } from '@templr/billing';
import { refresh } from 'next/cache';
import { currentEntitledUserId } from '../billing/server';

/** The image operations for the current request. */
export const assetsForRequest = assetOperations({
	assets: { confirmAssetUpload, createAssetFolder, createAssetUpload, deleteAsset, deleteAssetFolder, getAssetFolder, listAssetFolders, listAssets, renameAssetFolder, updateAsset },
	currentUser: currentEntitledUserId,
	quotas: configuredQuotas,
	refresh,
});
