/**
 * Rendering of templates stored in a workspace.
 *
 * @module
 */

import type { z } from 'zod';
import { getTemplate, readTemplate } from '../manage/manage';
import type { TemplatesResult } from '../types';
import { type RenderedTemplate, renderTemplate } from './render';
import type { templateValuesSchema } from './values';

/**
 * Renders a stored template of a workspace to email HTML and plain text.
 * Requires `template:read`, so every role, `viewer` included, may render.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @param values - Values for the template placeholders, by key; missing keys use the placeholder's fallback.
 * @returns The HTML and text, an access error, `not_found`, `invalid_input` for invalid values, `invalid_document` or `render_failed`.
 *
 * @example
 * ```ts
 * const result = await renderWorkspaceTemplate(session.data.user.id, params.workspaceId, params.templateId, { name: 'Jane' });
 * if (!result.ok) return toResponse(result.error);
 * return new Response(result.data.html, { headers: { 'content-type': 'text/html' } });
 * ```
 */
export async function renderWorkspaceTemplate(userId: string, workspaceId: string, templateId: string, values?: z.input<typeof templateValuesSchema>): Promise<TemplatesResult<RenderedTemplate>> {
	const template = await getTemplate(userId, workspaceId, templateId);
	if (!template.ok) return template;
	return await renderTemplate({ document: template.data.document, values });
}

/**
 * Renders a stored template like {@link renderWorkspaceTemplate}, without
 * checking access. Callers must have authorized the workspace already, e.g.
 * with `requireApiKey`, whose `workspaceId` is safe to pass here.
 *
 * @param workspaceId - An authorized workspace id.
 * @param templateId - The template from the request.
 * @param values - Values for the template placeholders, by key.
 */
export async function renderStoredTemplate(workspaceId: string, templateId: string, values?: z.input<typeof templateValuesSchema>): Promise<TemplatesResult<RenderedTemplate>> {
	const template = await readTemplate(workspaceId, templateId);
	if (!template.ok) return template;
	return await renderTemplate({ document: template.data.document, values });
}
