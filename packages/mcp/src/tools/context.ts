/**
 * The `get_workspace_context` tool: everything the model needs before it
 * builds an email, in one call.
 *
 * @module
 */

import type { CallToolResult } from '@modelcontextprotocol/server';
import type { McpAccess } from '@templr/auth';
import { MAX_PAGE_LIMIT } from '@templr/database/pagination';
import { SECTIONS } from '@templr/render/sections';
import { z } from 'zod';
import type { McpReader } from './reader';
import { errorResult, jsonResult } from './results';

/** The most reusable components listed; `componentsTotal` tells when there are more. */
export const MAX_CONTEXT_COMPONENTS = MAX_PAGE_LIMIT;

/** The sections of the library with the JSON Schema of their slots; the same for every workspace, so built once. */
const SECTION_CATALOG = SECTIONS.map(section => ({ description: section.description, key: section.key, slots: z.toJSONSchema(section.slots, { io: 'input' }) }));

/** The name and description of the tool. */
export const WORKSPACE_CONTEXT_TOOL = {
	description:
		'Call this first. Returns what an email of this workspace is built from: the brand kits (colors, fonts, logo and links; the default first), the pre-designed sections with the slots to fill in each one, the reusable components (header, footer…) and the asset folders. Also says whether you can only read (`read`) or also create and update templates (`write`).',
	name: 'get_workspace_context',
	title: 'Get the workspace context',
} as const;

/**
 * Reads the brand kits, the sections, the reusable components and the asset
 * folders of the caller's workspace.
 *
 * @param reader - The reads of the workspace.
 * @param access - The authenticated caller; its `workspaceId` filters every read.
 */
export async function getWorkspaceContext(reader: McpReader, access: McpAccess): Promise<CallToolResult> {
	const { workspaceId } = access;
	const [brandKits, components, folders] = await Promise.all([
		reader.brandKits(workspaceId),
		reader.components(workspaceId, { limit: MAX_CONTEXT_COMPONENTS, order: 'desc' }),
		reader.assetFolders(workspaceId),
	]);
	if (!brandKits.ok) return errorResult(brandKits.error);
	if (!components.ok) return errorResult(components.error);
	if (!folders.ok) return errorResult(folders.error);

	return jsonResult({
		access: access.access,
		assetFolders: folders.data.map(folder => ({ assetCount: folder.assetCount, id: folder.id, name: folder.name })),
		brandKits: brandKits.data.map(kit => ({ id: kit.id, isDefault: kit.isDefault, name: kit.name, settings: kit.settings })),
		components: components.data.items.map(component => ({ id: component.id, name: component.name })),
		componentsTotal: components.data.total,
		sections: SECTION_CATALOG,
	});
}
