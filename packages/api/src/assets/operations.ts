/**
 * Image operations of the web app: start an upload (the browser then sends
 * the file straight to the bucket), confirm it, list and delete images. The
 * user comes from the session; `@templr/assets` checks the role (editors and
 * above upload and delete, every member lists) and the workspace.
 *
 * Dependencies are injected so tests run without Next.js, a bucket or a database.
 *
 * @module
 */

import type * as assetsPackage from '@templr/assets';
import type { CreateUploadInput } from '@templr/assets';
import type { QuotaService } from '@templr/billing';
import { pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import { withinQuota } from '../actions/quota';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/assets` functions the operations use. */
export type AssetsApi = Pick<typeof assetsPackage, 'confirmAssetUpload' | 'createAssetUpload' | 'deleteAsset' | 'listAssets'>;

/** What the operations depend on. */
export interface AssetOperationsDeps extends SessionDeps {
	/** The assets package. */
	readonly assets: AssetsApi;
	/** The quotas of the instance; `null` without billing (nothing is limited). */
	readonly quotas: Pick<QuotaService, 'checkStorage'> | null;
}

/** Shapes only; the package validates types, sizes and ids (malformed or inaccessible ids return `not_found`). */
const workspaceArgs = z.object({ workspaceId: z.string() });
const assetArgs = workspaceArgs.extend({ assetId: z.string() });
const listArgs = workspaceArgs.extend({ query: pageQuerySchema.prefault({}) });
/** The size of an upload, read for the storage quota; the package validates the rest. */
const uploadSize = z.object({ sizeBytes: z.int().nonnegative() });

/** `cursor` and `limit` of the image list, both optional. */
export type AssetListQueryInput = z.input<typeof pageQuerySchema>;

/**
 * Creates the image operations.
 *
 * @param deps - The session reader, the page refresh and the assets package.
 */
export function assetOperations(deps: AssetOperationsDeps) {
	const { assets, quotas } = deps;
	const { read, write } = sessionRunners(deps);

	/** The storage quota of the workspace owner, checked before an upload starts. An invalid size is left to the package. */
	const storageQuota = (userId: string, workspaceId: string, input: CreateUploadInput) => {
		const size = uploadSize.safeParse(input);
		return quotas && size.success ? () => quotas.checkStorage(workspaceId, size.data.sizeBytes, { userId }) : null;
	};

	return {
		/** Confirms an upload once the browser has sent the file; returns the image with its public URL. */
		confirmUpload: (workspaceId: string, assetId: string) => write(assetArgs, { assetId, workspaceId }, (userId, args) => assets.confirmAssetUpload(userId, args.workspaceId, args.assetId)),

		/** Starts an upload within the storage quota of the workspace owner's plan: returns the presigned POST the browser sends the file to. Nothing changes on screen yet. */
		createUpload: (workspaceId: string, input: CreateUploadInput) =>
			read(workspaceArgs, { workspaceId }, (userId, args) => withinQuota(storageQuota(userId, args.workspaceId, input), () => assets.createAssetUpload(userId, args.workspaceId, input))),

		/** Deletes an image from the bucket. */
		delete: (workspaceId: string, assetId: string) => write(assetArgs, { assetId, workspaceId }, (userId, args) => assets.deleteAsset(userId, args.workspaceId, args.assetId)),

		/** Lists the workspace's images, newest first. */
		list: (workspaceId: string, query?: AssetListQueryInput) => read(listArgs, { query, workspaceId }, (userId, args) => assets.listAssets(userId, args.workspaceId, args.query)),
	};
}

/** The image operations. */
export type AssetOperations = ReturnType<typeof assetOperations>;
