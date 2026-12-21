/**
 * The `create_template` and `update_template` tools: they save drafts the
 * user finishes in the editor; nothing is published.
 *
 * @module
 */

import type { CallToolResult } from '@modelcontextprotocol/server';
import type { McpAccess } from '@templr/auth';
import { type TemplateNode, templateAttributeValueSchema, templateDocumentSchema } from '@templr/render/document';
import { fillSection, SECTION_KEYS, sectionInputSchema } from '@templr/render/sections';
import { variablesFromText } from '@templr/render/variables';
import { MAX_TEMPLATE_NAME_LENGTH } from '@templr/templates/schemas';
import { z } from 'zod';
import type { ReadResult } from './reader';
import { errorResult, jsonResult } from './results';
import { writerActor } from './write-access';
import type { McpWriter } from './writer';

/** The most sections of one email. */
export const MAX_SECTIONS_PER_EMAIL = 20;

// The slots of each section are not repeated here: get_workspace_context describes them, and every call resends the tool definitions.
const sections = z
	.array(z.strictObject({ content: z.looseObject({}).describe('The slots of the section.'), key: z.enum(SECTION_KEYS) }))
	.min(1)
	.max(MAX_SECTIONS_PER_EMAIL)
	.optional()
	.describe('The email as sections from get_workspace_context, top to bottom, each with its slots filled. Give this or `document`, not both.');

const document = z
	.looseObject({ type: z.literal('doc') })
	.optional()
	.describe('The whole email as a document, in the format get_template returns. Only for what sections cannot express, e.g. a reusable component. Give this or `sections`.');

const name = z.string().trim().min(1).max(MAX_TEMPLATE_NAME_LENGTH);
const brandKitId = z.uuid();

/** The arguments of `create_template`. */
export const createTemplateInputSchema = z.object({
	brandKitId: brandKitId.optional().describe('A brand kit from get_workspace_context; the default one when not given.'),
	document,
	name: name.describe('The name of the template.'),
	sections,
});

/** The parsed arguments of `create_template`. */
export type CreateTemplateInput = z.output<typeof createTemplateInputSchema>;

/** The arguments of `update_template`. */
export const updateTemplateInputSchema = z.object({
	brandKitId: brandKitId.nullable().optional().describe('Another brand kit; `null` for the default one.'),
	document,
	name: name.optional().describe('A new name.'),
	sections,
	templateId: z.uuid().describe('The id of a template from list_templates.'),
});

/** The parsed arguments of `update_template`. */
export type UpdateTemplateInput = z.output<typeof updateTemplateInputSchema>;

/** The name and description of `create_template`. */
export const CREATE_TEMPLATE_TOOL = {
	description:
		'Creates an email as a draft from sections (preferred) or a whole document, styled by a brand kit. Returns its id and `editorUrl`, the link where the user finishes it: give it to them. Nothing is published or sent. Prefer the sections of the workspace and use a whole `document` only for what they cannot express. Do not set fixed pixel widths unless the user asks for them, so the email adapts to narrow screens; use columns for content side by side. Do not add an unsubscribe link unless the user asks or the brand kit defines one.',
	name: 'create_template',
	title: 'Create a template',
} as const;

/** The name and description of `update_template`. */
export const UPDATE_TEMPLATE_TOOL = {
	description:
		'Changes the draft of a template: its name, its brand kit or its content. `sections` or `document` replace the whole content, so read it with get_template first and keep what should stay. Nothing is published: the user publishes from the editor. Keep to the sections of the workspace where you can, do not set fixed pixel widths unless the user asks for them, and do not add an unsubscribe link unless the user asks or the brand kit defines one.',
	name: 'update_template',
	title: 'Update a template',
} as const;

/** The document with its `{{ variables }}` written as text turned into variable nodes; a value that is not a document is left as is. */
function withVariables(content: z.output<typeof templateAttributeValueSchema>): z.output<typeof templateAttributeValueSchema> {
	const document = templateDocumentSchema.safeParse(content);
	if (!document.success) return content;
	return templateAttributeValueSchema.parse({ ...document.data, content: variablesFromText(document.data.content) });
}

/** The content a call describes: `undefined` when it has none. */
function contentOf(input: Pick<CreateTemplateInput, 'document' | 'sections'>): ReadResult<z.output<typeof templateAttributeValueSchema> | undefined> {
	if (input.sections && input.document) return { error: { code: 'invalid_input', message: 'Give `sections` or `document`, not both.' }, ok: false };
	if (input.document) {
		const json = templateAttributeValueSchema.safeParse(input.document);
		return json.success ? { data: withVariables(json.data), ok: true } : { error: { code: 'invalid_document', message: 'The document is not JSON.' }, ok: false };
	}
	if (!input.sections) return { data: undefined, ok: true };

	const blocks: TemplateNode[] = [];
	const issues: string[] = [];
	for (const [index, section] of input.sections.entries()) {
		const parsed = sectionInputSchema.safeParse(section);
		if (!parsed.success) {
			issues.push(...parsed.error.issues.map(issue => `sections.${index}.${issue.path.map(String).join('.')}: ${issue.message}`));
			continue;
		}
		const filled = fillSection(parsed.data);
		if (filled.ok) blocks.push(...filled.data);
		else issues.push(...filled.error.issues.map(issue => `sections.${index}: ${issue}`));
	}
	if (issues.length > 0) return { error: { code: 'invalid_input', issues, message: 'The content does not fit the slots of the sections.' }, ok: false };
	// Blocks are JSON; parsing drops the readonly node types.
	return { data: templateAttributeValueSchema.parse({ content: variablesFromText(blocks), type: 'doc' }), ok: true };
}

/** What both tools return: the document is left out, the model just sent it. */
function savedResult(writer: McpWriter, template: { readonly id: string; readonly name: string }): CallToolResult {
	return jsonResult({ editorUrl: writer.editorUrl(template.id), id: template.id, name: template.name });
}

/**
 * Creates a draft in the caller's workspace. Requires write access.
 *
 * @param writer - The writes of the workspace.
 * @param access - The authenticated caller; its `workspaceId` receives the template.
 * @param input - The parsed arguments.
 */
export async function createTemplate(writer: McpWriter, access: McpAccess, input: CreateTemplateInput): Promise<CallToolResult> {
	const actor = writerActor(access);
	if (!actor.ok) return errorResult(actor.error);

	const content = contentOf(input);
	if (!content.ok) return errorResult(content.error);
	if (content.data === undefined) return errorResult({ code: 'invalid_input', message: 'Give the content of the email as `sections` or `document`.' });

	const quota = await writer.templateQuota(access.workspaceId);
	if (!quota.ok) return errorResult(quota.error);

	const created = await writer.insertTemplate(access.workspaceId, { brandKitId: input.brandKitId, document: content.data, name: input.name }, actor.data);
	return created.ok ? savedResult(writer, created.data) : errorResult(created.error);
}

/**
 * Changes the draft of a template of the caller's workspace; others are
 * `not_found`. Requires write access.
 *
 * @param writer - The writes of the workspace.
 * @param access - The authenticated caller; its `workspaceId` filters the write.
 * @param input - The parsed arguments.
 */
export async function updateTemplate(writer: McpWriter, access: McpAccess, input: UpdateTemplateInput): Promise<CallToolResult> {
	const actor = writerActor(access);
	if (!actor.ok) return errorResult(actor.error);

	const content = contentOf(input);
	if (!content.ok) return errorResult(content.error);

	const changes = {
		...(input.brandKitId === undefined ? {} : { brandKitId: input.brandKitId }),
		...(content.data === undefined ? {} : { document: content.data }),
		...(input.name === undefined ? {} : { name: input.name }),
	};
	const saved = await writer.saveTemplate(access.workspaceId, input.templateId, changes, actor.data);
	return saved.ok ? savedResult(writer, saved.data) : errorResult(saved.error);
}
