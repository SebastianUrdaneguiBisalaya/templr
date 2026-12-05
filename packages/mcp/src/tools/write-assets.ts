/**
 * The `upload_asset` and `describe_assets` tools: images added from a public
 * URL, and what each one shows.
 *
 * @module
 */

import type { CallToolResult } from '@modelcontextprotocol/server';
import { MAX_ASSET_DESCRIPTION_LENGTH, MAX_ASSET_NAME_LENGTH, MAX_ASSET_URL_LENGTH } from '@templr/assets/schemas';
import type { McpAccess } from '@templr/auth';
import { z } from 'zod';
import { errorResult, jsonResult } from './results';
import { writerActor } from './write-access';
import type { McpWriter } from './writer';

/** The most images described per call. */
export const MAX_DESCRIPTIONS_PER_CALL = 20;

const description = z.string().trim().min(1).max(MAX_ASSET_DESCRIPTION_LENGTH).describe('What the image shows, used as its alt text.');

/** The arguments of `upload_asset`. */
export const uploadAssetInputSchema = z.object({
	description: description.optional(),
	folderId: z.uuid().optional().describe('An asset folder from get_workspace_context; outside every folder when not given.'),
	name: z.string().trim().min(1).max(MAX_ASSET_NAME_LENGTH).optional().describe("The file name; the URL's when not given."),
	url: z.string().min(1).max(MAX_ASSET_URL_LENGTH).describe('The public http or https URL of a PNG, JPEG, GIF or WebP image.'),
});

/** The parsed arguments of `upload_asset`. */
export type UploadAssetInput = z.output<typeof uploadAssetInputSchema>;

/** The arguments of `describe_assets`. */
export const describeAssetsInputSchema = z.object({
	assets: z
		.array(z.object({ description, id: z.uuid().describe('The id of an image from list_assets.') }))
		.min(1)
		.max(MAX_DESCRIPTIONS_PER_CALL),
});

/** The parsed arguments of `describe_assets`. */
export type DescribeAssetsInput = z.output<typeof describeAssetsInputSchema>;

/** The name and description of `upload_asset`. */
export const UPLOAD_ASSET_TOOL = {
	description: 'Uploads an image from a public URL to the workspace, optionally into a folder, and returns its URL to use in an email.',
	name: 'upload_asset',
	title: 'Upload an image',
} as const;

/** The name and description of `describe_assets`. */
export const DESCRIBE_ASSETS_TOOL = {
	description: `Saves the description of images you have looked at with list_assets, so they can be found by search and have alt text. At most ${MAX_DESCRIPTIONS_PER_CALL} per call.`,
	name: 'describe_assets',
	title: 'Describe images',
} as const;

/**
 * Downloads an image and stores it in the caller's workspace. Requires write
 * access; in the cloud it must fit the storage of the owner's plan.
 *
 * @param writer - The writes of the workspace.
 * @param access - The authenticated caller; its `workspaceId` receives the image.
 * @param input - The parsed arguments.
 */
export async function uploadAsset(writer: McpWriter, access: McpAccess, input: UploadAssetInput): Promise<CallToolResult> {
	const actor = writerActor(access);
	if (!actor.ok) return errorResult(actor.error);

	const image = await writer.downloadImage(input.url);
	if (!image.ok) return errorResult(image.error);
	const quota = await writer.storageQuota(access.workspaceId, image.data.bytes.byteLength);
	if (!quota.ok) return errorResult(quota.error);

	const asset = await writer.importImage(access.workspaceId, image.data, input, actor.data);
	if (!asset.ok) return errorResult(asset.error);
	const { description: saved, folderId, height, id, name, url, width } = asset.data;
	return jsonResult({ description: saved, folderId, height, id, name, url, width });
}

/**
 * Saves the description of images of the caller's workspace. Each one is
 * independent: the failed ones are listed with their error, and the result is
 * an error only when none was saved. Requires write access.
 *
 * @param writer - The writes of the workspace.
 * @param access - The authenticated caller; its `workspaceId` filters every write.
 * @param input - The parsed arguments.
 */
export async function describeAssets(writer: McpWriter, access: McpAccess, input: DescribeAssetsInput): Promise<CallToolResult> {
	const actor = writerActor(access);
	if (!actor.ok) return errorResult(actor.error);

	const updated: string[] = [];
	const failed: { readonly id: string; readonly error: string }[] = [];
	let lastError: Parameters<typeof errorResult>[0] | null = null;
	for (const asset of input.assets) {
		const result = await writer.updateAsset(access.workspaceId, asset.id, { description: asset.description });
		if (result.ok) updated.push(asset.id);
		else {
			lastError = result.error;
			failed.push({ error: result.error.code, id: asset.id });
		}
	}
	return updated.length === 0 && lastError !== null ? errorResult(lastError) : jsonResult({ failed, updated });
}
