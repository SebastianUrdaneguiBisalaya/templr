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
export { registerReadTools, registerWriteTools } from './server/tools';
export { databaseMcpWriter } from './server/writer';
export { LIST_ASSETS_TOOL, type ListAssetsInput, listAssets, listAssetsInputSchema, MAX_ASSETS_PER_CALL, ROOT_FOLDER } from './tools/assets';
export { getWorkspaceContext, MAX_CONTEXT_COMPONENTS, WORKSPACE_CONTEXT_TOOL } from './tools/context';
export { PREVIEW_TEMPLATE_TOOL, type PreviewTemplateInput, previewTemplate, previewTemplateInputSchema } from './tools/preview';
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
export {
	DESCRIBE_ASSETS_TOOL,
	type DescribeAssetsInput,
	describeAssets,
	describeAssetsInputSchema,
	MAX_DESCRIPTIONS_PER_CALL,
	UPLOAD_ASSET_TOOL,
	type UploadAssetInput,
	uploadAsset,
	uploadAssetInputSchema,
} from './tools/write-assets';
export {
	CREATE_TEMPLATE_TOOL,
	type CreateTemplateInput,
	createTemplate,
	createTemplateInputSchema,
	MAX_SECTIONS_PER_EMAIL,
	UPDATE_TEMPLATE_TOOL,
	type UpdateTemplateInput,
	updateTemplate,
	updateTemplateInputSchema,
} from './tools/write-templates';
export type { McpWriter } from './tools/writer';
