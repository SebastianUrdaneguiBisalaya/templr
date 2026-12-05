/**
 * Registers the tools on the MCP server of one request. Few, complete tools:
 * every call resends all their definitions to the model.
 *
 * @module
 */

import type { McpServer } from '@modelcontextprotocol/server';
import type { McpAccess } from '@templr/auth';
import { LIST_ASSETS_TOOL, listAssets, listAssetsInputSchema } from '../tools/assets';
import { getWorkspaceContext, WORKSPACE_CONTEXT_TOOL } from '../tools/context';
import { PREVIEW_TEMPLATE_TOOL, previewTemplate, previewTemplateInputSchema } from '../tools/preview';
import type { McpReader } from '../tools/reader';
import { GET_TEMPLATE_TOOL, getTemplate, getTemplateInputSchema, LIST_TEMPLATES_TOOL, listTemplates, listTemplatesInputSchema } from '../tools/templates';
import { DESCRIBE_ASSETS_TOOL, describeAssets, describeAssetsInputSchema, UPLOAD_ASSET_TOOL, uploadAsset, uploadAssetInputSchema } from '../tools/write-assets';
import { CREATE_TEMPLATE_TOOL, createTemplate, createTemplateInputSchema, UPDATE_TEMPLATE_TOOL, updateTemplate, updateTemplateInputSchema } from '../tools/write-templates';
import type { McpWriter } from '../tools/writer';

/** The hints of tools that only read the workspace. */
const READ_ONLY = { destructiveHint: false, idempotentHint: true, openWorldHint: false, readOnlyHint: true } as const;

/**
 * Registers the read tools, bound to the authenticated caller: every tool
 * reads only the caller's workspace.
 *
 * @param server - The MCP server of the request.
 * @param reader - The reads of the workspace.
 * @param access - The authenticated caller.
 */
export function registerReadTools(server: McpServer, reader: McpReader, access: McpAccess): void {
	server.registerTool(WORKSPACE_CONTEXT_TOOL.name, { annotations: READ_ONLY, description: WORKSPACE_CONTEXT_TOOL.description, title: WORKSPACE_CONTEXT_TOOL.title }, async () =>
		getWorkspaceContext(reader, access)
	);
	server.registerTool(LIST_ASSETS_TOOL.name, { annotations: READ_ONLY, description: LIST_ASSETS_TOOL.description, inputSchema: listAssetsInputSchema, title: LIST_ASSETS_TOOL.title }, async input =>
		listAssets(reader, access, input)
	);
	server.registerTool(
		LIST_TEMPLATES_TOOL.name,
		{ annotations: READ_ONLY, description: LIST_TEMPLATES_TOOL.description, inputSchema: listTemplatesInputSchema, title: LIST_TEMPLATES_TOOL.title },
		async input => listTemplates(reader, access, input)
	);
	server.registerTool(
		GET_TEMPLATE_TOOL.name,
		{ annotations: READ_ONLY, description: GET_TEMPLATE_TOOL.description, inputSchema: getTemplateInputSchema, title: GET_TEMPLATE_TOOL.title },
		async input => getTemplate(reader, access, input)
	);
	server.registerTool(
		PREVIEW_TEMPLATE_TOOL.name,
		{ annotations: READ_ONLY, description: PREVIEW_TEMPLATE_TOOL.description, inputSchema: previewTemplateInputSchema, title: PREVIEW_TEMPLATE_TOOL.title },
		async input => previewTemplate(reader, access, input)
	);
}

/** The hints of tools that add something new to the workspace. */
const ADDS = { destructiveHint: false, idempotentHint: false, openWorldHint: false, readOnlyHint: false } as const;

/** The hints of tools that replace something the workspace has. */
const REPLACES = { destructiveHint: true, idempotentHint: true, openWorldHint: false, readOnlyHint: false } as const;

/**
 * Registers the write tools, bound to the authenticated caller. They are
 * listed for every caller; one without write access gets a `forbidden` result
 * that says why.
 *
 * @param server - The MCP server of the request.
 * @param writer - The writes of the workspace.
 * @param access - The authenticated caller.
 */
export function registerWriteTools(server: McpServer, writer: McpWriter, access: McpAccess): void {
	server.registerTool(
		CREATE_TEMPLATE_TOOL.name,
		{ annotations: ADDS, description: CREATE_TEMPLATE_TOOL.description, inputSchema: createTemplateInputSchema, title: CREATE_TEMPLATE_TOOL.title },
		async input => createTemplate(writer, access, input)
	);
	server.registerTool(
		UPDATE_TEMPLATE_TOOL.name,
		{ annotations: REPLACES, description: UPDATE_TEMPLATE_TOOL.description, inputSchema: updateTemplateInputSchema, title: UPDATE_TEMPLATE_TOOL.title },
		async input => updateTemplate(writer, access, input)
	);
	server.registerTool(
		UPLOAD_ASSET_TOOL.name,
		// It downloads from any public URL.
		{ annotations: { ...ADDS, openWorldHint: true }, description: UPLOAD_ASSET_TOOL.description, inputSchema: uploadAssetInputSchema, title: UPLOAD_ASSET_TOOL.title },
		async input => uploadAsset(writer, access, input)
	);
	server.registerTool(
		DESCRIBE_ASSETS_TOOL.name,
		{ annotations: REPLACES, description: DESCRIBE_ASSETS_TOOL.description, inputSchema: describeAssetsInputSchema, title: DESCRIBE_ASSETS_TOOL.title },
		async input => describeAssets(writer, access, input)
	);
}
