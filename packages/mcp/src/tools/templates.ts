/**
 * The `list_templates` and `get_template` tools: the templates of the
 * workspace, to update one or to start from it.
 *
 * @module
 */

import type { CallToolResult } from '@modelcontextprotocol/server';
import type { McpAccess } from '@templr/auth';
import { DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT, sortablePageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import type { McpReader } from './reader';
import { errorResult, jsonResult } from './results';

/** The arguments of `list_templates`. */
export const listTemplatesInputSchema = z.object({
	cursor: z.string().min(1).optional().describe('The `nextCursor` of the previous call, to see the next templates.'),
	limit: z.number().int().min(1).max(MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT).describe(`How many templates to return, at most ${MAX_PAGE_LIMIT}.`),
});

/** The parsed arguments of `list_templates`. */
export type ListTemplatesInput = z.output<typeof listTemplatesInputSchema>;

/** The arguments of `get_template`. */
export const getTemplateInputSchema = z.object({
	templateId: z.uuid().describe('The id of a template from list_templates.'),
});

/** The parsed arguments of `get_template`. */
export type GetTemplateInput = z.output<typeof getTemplateInputSchema>;

/** The name and description of `list_templates`. */
export const LIST_TEMPLATES_TOOL = {
	description: 'Lists the templates (emails) of the workspace, most recently updated first, without their content. Pass `nextCursor` to see more.',
	name: 'list_templates',
	title: 'List templates',
} as const;

/** The name and description of `get_template`. */
export const GET_TEMPLATE_TOOL = {
	description: 'Reads a template with its current content: its document (the blocks of the email, as JSON) and the brand kit it renders with (`null` for the default brand kit).',
	name: 'get_template',
	title: 'Get a template',
} as const;

/**
 * Lists a page of the caller's workspace templates.
 *
 * @param reader - The reads of the workspace.
 * @param access - The authenticated caller; its `workspaceId` filters the read.
 * @param input - The parsed arguments.
 */
export async function listTemplates(reader: McpReader, access: McpAccess, input: ListTemplatesInput): Promise<CallToolResult> {
	const query = sortablePageQuerySchema.safeParse({ cursor: input.cursor, limit: input.limit });
	if (!query.success) return errorResult({ code: 'invalid_input', message: 'The cursor is invalid.' });

	const page = await reader.templates(access.workspaceId, query.data);
	if (!page.ok) return errorResult(page.error);
	return jsonResult({
		items: page.data.items.map(template => ({ createdAt: template.createdAt, id: template.id, name: template.name, updatedAt: template.updatedAt })),
		nextCursor: page.data.nextCursor,
		total: page.data.total,
	});
}

/**
 * Reads a template of the caller's workspace; others are `not_found`.
 *
 * @param reader - The reads of the workspace.
 * @param access - The authenticated caller; its `workspaceId` filters the read.
 * @param input - The parsed arguments.
 */
export async function getTemplate(reader: McpReader, access: McpAccess, input: GetTemplateInput): Promise<CallToolResult> {
	const template = await reader.template(access.workspaceId, input.templateId);
	if (!template.ok) return errorResult(template.error);
	const { brandKitId, createdAt, document, id, name, updatedAt } = template.data;
	return jsonResult({ brandKitId, createdAt, document, id, name, updatedAt });
}
