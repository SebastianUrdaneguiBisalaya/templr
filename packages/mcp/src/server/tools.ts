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
import type { McpReader } from '../tools/reader';
import { GET_TEMPLATE_TOOL, getTemplate, getTemplateInputSchema, LIST_TEMPLATES_TOOL, listTemplates, listTemplatesInputSchema } from '../tools/templates';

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
}
