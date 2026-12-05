/**
 * The `preview_template` tool: the final HTML of a draft, so the model can
 * check its own result.
 *
 * @module
 */

import type { CallToolResult } from '@modelcontextprotocol/server';
import type { McpAccess } from '@templr/auth';
import { z } from 'zod';
import type { McpReader } from './reader';
import { errorResult } from './results';

/** The arguments of the tool. */
export const previewTemplateInputSchema = z.object({
	templateId: z.uuid().describe('The id of a template.'),
	values: z.record(z.string().min(1), z.string()).optional().describe('Sample values for the {{variables}}, by name; missing ones use their fallback.'),
});

/** The parsed arguments of the tool. */
export type PreviewTemplateInput = z.output<typeof previewTemplateInputSchema>;

/** The name and description of the tool. */
export const PREVIEW_TEMPLATE_TOOL = {
	description: 'Renders the draft of a template to the final email HTML, with its brand kit and components, to check the result. Publishes and sends nothing.',
	name: 'preview_template',
	title: 'Preview a template',
} as const;

/**
 * Renders the draft of a template of the caller's workspace; others are
 * `not_found`. Read access is enough.
 *
 * @param reader - The reads of the workspace.
 * @param access - The authenticated caller; its `workspaceId` filters the read.
 * @param input - The parsed arguments.
 */
export async function previewTemplate(reader: McpReader, access: McpAccess, input: PreviewTemplateInput): Promise<CallToolResult> {
	const rendered = await reader.preview(access.workspaceId, input.templateId, input.values);
	return rendered.ok ? { content: [{ text: rendered.data.html, type: 'text' }] } : errorResult(rendered.error);
}
