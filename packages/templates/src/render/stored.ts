/**
 * Rendering of templates stored in a workspace.
 *
 * @module
 */

import { BRAND_VARIABLE_PREFIX } from '@templr/render/brand';
import type { templateValuesSchema } from '@templr/render/values';
import { listTemplateVariables, type TemplateVariable } from '@templr/render/variables';
import type { z } from 'zod';
import { getTemplate, readTemplate } from '../manage/manage';
import type { Template } from '../manage/schemas';
import type { TemplatesResult } from '../types';
import { getTemplateVersion, readPublishedVersion } from '../versions/versions';
import { brandOf, brandOfTemplate } from './brand';
import { type RenderedTemplate, renderTemplate } from './render';
import { resolveComponents } from './resolve';

/** Renders a draft with the current content of its components and its brand kit. */
async function renderDraft(template: Template, values?: z.input<typeof templateValuesSchema>): Promise<TemplatesResult<RenderedTemplate>> {
	const document = await resolveComponents(template.workspaceId, template.document);
	if (!document.ok) return document;
	const brand = await brandOf(template.workspaceId, template.brandKitId);
	if (!brand.ok) return brand;
	return await renderTemplate({ brand: brand.data, document: document.data, values });
}

/**
 * Renders the draft of a stored template of a workspace to email HTML and
 * plain text, e.g. for previews in the editor. Components render with their
 * current content.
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
	return await renderDraft(template.data, values);
}

/**
 * Renders one published version of a stored template of a workspace, e.g. for
 * previews of past versions. Requires `template:read`, like
 * {@link renderWorkspaceTemplate}.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @param version - The version number from the request, e.g. `3` or `'3'`.
 * @param values - Values for the template placeholders, by key; missing keys use the placeholder's fallback.
 * @returns The HTML and text, an access error, `not_found`, `invalid_input` for invalid values, `invalid_document` or `render_failed`.
 */
export async function renderWorkspaceTemplateVersion(
	userId: string,
	workspaceId: string,
	templateId: string,
	version: number | string,
	values?: z.input<typeof templateValuesSchema>
): Promise<TemplatesResult<RenderedTemplate>> {
	const found = await getTemplateVersion(userId, workspaceId, templateId, version);
	if (!found.ok) return found;
	const brand = await brandOfTemplate(found.data.workspaceId, found.data.templateId);
	if (!brand.ok) return brand;
	return await renderTemplate({ brand: brand.data, document: found.data.document, values });
}

/**
 * Renders the draft of a stored template like {@link renderWorkspaceTemplate}, without
 * checking access. Callers must have authorized the workspace already, e.g.
 * with `requireApiKey`, whose `workspaceId` is safe to pass here.
 *
 * @param workspaceId - An authorized workspace id.
 * @param templateId - The template from the request.
 * @param values - Values for the template placeholders, by key.
 */
export async function renderDraftTemplate(workspaceId: string, templateId: string, values?: z.input<typeof templateValuesSchema>): Promise<TemplatesResult<RenderedTemplate>> {
	const template = await readTemplate(workspaceId, templateId);
	if (!template.ok) return template;
	return await renderDraft(template.data, values);
}

/**
 * Renders the latest published version of a template, without checking
 * access. This is what API consumers get, so drafts in progress never reach
 * them. Callers must have authorized the workspace already, e.g. with
 * `requireApiKey`.
 *
 * @param workspaceId - An authorized workspace id.
 * @param templateId - The template from the request.
 * @param values - Values for the template placeholders, by key.
 * @returns The HTML and text, or `not_found` when the template was never published.
 */
export async function renderPublishedTemplate(workspaceId: string, templateId: string, values?: z.input<typeof templateValuesSchema>): Promise<TemplatesResult<RenderedTemplate>> {
	const version = await readPublishedVersion(workspaceId, templateId);
	if (!version.ok) return version;
	const brand = await brandOfTemplate(version.data.workspaceId, version.data.templateId);
	if (!brand.ok) return brand;
	return await renderTemplate({ brand: brand.data, document: version.data.document, values });
}

/**
 * Lists the variables of a template's draft, those inside its components
 * included, once per key, in document order; e.g. for the editor preview.
 * The brand variables are left out: the brand kit fills them.
 * Requires `template:read`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @returns The variables, an access error or `not_found`.
 */
export async function listWorkspaceTemplateVariables(userId: string, workspaceId: string, templateId: string): Promise<TemplatesResult<readonly TemplateVariable[]>> {
	const template = await getTemplate(userId, workspaceId, templateId);
	if (!template.ok) return template;
	const document = await resolveComponents(template.data.workspaceId, template.data.document);
	// The brand kit fills its variables (the legal links), so they are not asked for.
	return document.ok ? { data: listTemplateVariables(document.data).filter(variable => !variable.key.startsWith(BRAND_VARIABLE_PREFIX)), ok: true } : document;
}
