/**
 * Importing an HTML email as a new template.
 *
 * @module
 */

import { z } from 'zod';
import { failure, fromZodError, success } from '../errors';
import { authorize } from '../manage/access';
import { createTemplate } from '../manage/manage';
import { type Template, templateNameSchema } from '../manage/schemas';
import type { TemplatesResult } from '../types';
import { convertHtmlEmail, type HtmlImportReport } from './convert';

/** The fields of an import: the new template's name and the HTML email. Its size is checked by {@link convertHtmlEmail}. */
export const importTemplateInputSchema = z.object({
	html: z.string().min(1),
	name: templateNameSchema,
});

/** The fields of an import. */
export type ImportTemplateInput = z.input<typeof importTemplateInputSchema>;

/** A template created from an HTML email, with what the import simplified. */
export interface ImportedTemplate {
	readonly report: HtmlImportReport;
	readonly template: Template;
}

/**
 * Creates a template from an HTML email, converted into editable blocks
 * ({@link convertHtmlEmail}). Requires `template:create` (`viewer` gets
 * `forbidden`), checked before converting.
 *
 * @example
 * ```ts
 * const imported = await importTemplate(session.data.user.id, workspaceId, { html, name: 'Welcome' });
 * if (imported.ok) console.log(imported.data.template.id, imported.data.report.htmlBlocks);
 * ```
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param input - The name and the HTML.
 * @returns The new template and the report, an access error, `invalid_input` (empty name, empty or too large HTML) or `invalid_document`.
 */
export async function importTemplate(userId: string, workspaceId: string, input: ImportTemplateInput): Promise<TemplatesResult<ImportedTemplate>> {
	const access = await authorize(userId, workspaceId, 'create');
	if (!access.ok) return access;

	const parsed = importTemplateInputSchema.safeParse(input);
	if (!parsed.success) return failure(fromZodError('invalid_input', 'Invalid import.', parsed.error));

	const converted = convertHtmlEmail(parsed.data.html);
	if (!converted.ok) return converted;

	const created = await createTemplate(userId, workspaceId, { document: converted.data.document, name: parsed.data.name });
	if (!created.ok) return created;
	return success({ report: converted.data.report, template: created.data });
}
