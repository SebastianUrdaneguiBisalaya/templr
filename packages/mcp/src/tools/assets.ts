/**
 * The `list_assets` tool: the images of a folder or a search, with small
 * previews the model can look at to pick the right one.
 *
 * @module
 */

import type { CallToolResult, ImageContent, TextContent } from '@modelcontextprotocol/server';
import type { AssetScope } from '@templr/assets';
import { MAX_ASSET_SEARCH_LENGTH } from '@templr/assets/schemas';
import type { McpAccess } from '@templr/auth';
import { pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import type { McpReader } from './reader';
import { errorResult } from './results';

/** The most images listed per call: each one comes with its preview, which the model reads as an image. */
export const MAX_ASSETS_PER_CALL = 8;

/** The `folder` value of the images outside every folder. */
export const ROOT_FOLDER = 'root';

/** The arguments of the tool. */
export const listAssetsInputSchema = z.object({
	cursor: z.string().min(1).optional().describe('The `nextCursor` of the previous call, to see the next images.'),
	folder: z
		.union([z.uuid(), z.literal(ROOT_FOLDER)])
		.optional()
		.describe('The id of an asset folder from get_workspace_context, or "root" for the images outside every folder. Every image when it is not given.'),
	limit: z.number().int().min(1).max(MAX_ASSETS_PER_CALL).default(MAX_ASSETS_PER_CALL).describe(`How many images to return, at most ${MAX_ASSETS_PER_CALL}.`),
	search: z.string().trim().min(1).max(MAX_ASSET_SEARCH_LENGTH).optional().describe('Only images whose name or description contains this text, whatever its case.'),
});

/** The parsed arguments of the tool. */
export type ListAssetsInput = z.output<typeof listAssetsInputSchema>;

/** The name and description of the tool. */
export const LIST_ASSETS_TOOL = {
	description: `Lists the images of the workspace, newest first: every image, those of one folder, or those matching a search. Each image comes with its URL (to use in the email), its size in pixels, its description and a small preview you can look at. At most ${MAX_ASSETS_PER_CALL} per call; pass \`nextCursor\` to see more.`,
	name: 'list_assets',
	title: 'List images',
} as const;

/** The `folder` argument as a list scope. */
function scopeOf(folder: string | undefined): AssetScope {
	if (folder === undefined) return 'all';
	return { folderId: folder === ROOT_FOLDER ? null : folder };
}

/**
 * Lists a page of the caller's workspace images with their previews: the
 * JSON list first, then each preview after a line naming its image. An image
 * whose preview cannot be read is listed with `preview: false`.
 *
 * @param reader - The reads of the workspace.
 * @param access - The authenticated caller; its `workspaceId` filters every read.
 * @param input - The parsed arguments.
 */
export async function listAssets(reader: McpReader, access: McpAccess, input: ListAssetsInput): Promise<CallToolResult> {
	const query = pageQuerySchema.safeParse({ cursor: input.cursor, limit: input.limit });
	if (!query.success) return errorResult({ code: 'invalid_input', message: 'The cursor is invalid.' });

	const page = await reader.assets(access.workspaceId, query.data, scopeOf(input.folder), input.search);
	if (!page.ok) return errorResult(page.error);

	const previews = await Promise.all(page.data.items.map(asset => reader.assetPreview(access.workspaceId, asset)));
	const items = page.data.items.map((asset, index) => ({
		description: asset.description,
		folderId: asset.folderId,
		height: asset.height,
		id: asset.id,
		name: asset.name,
		preview: previews[index]?.ok === true,
		url: asset.url,
		width: asset.width,
	}));

	const images = page.data.items.flatMap((asset, index): (TextContent | ImageContent)[] => {
		const preview = previews[index];
		if (!preview?.ok) return [];
		return [
			{ text: `Preview of ${asset.id}`, type: 'text' },
			{ data: Buffer.from(preview.data.body).toString('base64'), mimeType: preview.data.contentType, type: 'image' },
		];
	});

	return { content: [{ text: JSON.stringify({ items, nextCursor: page.data.nextCursor, total: page.data.total }), type: 'text' }, ...images] };
}
