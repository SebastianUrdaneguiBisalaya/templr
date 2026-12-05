/**
 * The MCP server of Templr: the tools AI clients (Claude, ChatGPT, Codex…)
 * call to read a workspace and build emails from its sections, brand kits
 * and images. Served by `apps/web` at `/api/mcp`.
 *
 * @packageDocumentation
 */

export { mcpRoute } from './server/app';
export { databaseMcpReader } from './server/reader';
export { createMcpRoute, MCP_INSTRUCTIONS, type McpRouteDeps } from './server/route';
export { registerReadTools } from './server/tools';
export { LIST_ASSETS_TOOL, type ListAssetsInput, listAssets, listAssetsInputSchema, MAX_ASSETS_PER_CALL, ROOT_FOLDER } from './tools/assets';
export { getWorkspaceContext, MAX_CONTEXT_COMPONENTS, WORKSPACE_CONTEXT_TOOL } from './tools/context';
export type { McpReader, ReadError, ReadResult } from './tools/reader';
export { errorResult, jsonResult, SERVER_ERROR_MESSAGE } from './tools/results';
export {
	GET_TEMPLATE_TOOL,
	type GetTemplateInput,
	getTemplate,
	getTemplateInputSchema,
	LIST_TEMPLATES_TOOL,
	type ListTemplatesInput,
	listTemplates,
	listTemplatesInputSchema,
} from './tools/templates';
