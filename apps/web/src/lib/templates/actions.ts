'use server';

/**
 * Server Actions for templates, called from Client Components (the editor,
 * forms and buttons). Each one reads the user from the session, lets
 * `@templr/templates` check the role and the workspace, and returns an
 * {@link ActionResult}. Writes refresh the current page on success.
 *
 * @module
 */

import type { ActionResult, PreviewValues } from '@templr/api';
import type { CreateTemplateInput, DeletedTemplate, ImportedTemplate, ImportTemplateInput, RenderedTemplate, Template, TemplateVersion, UpdateTemplateInput } from '@templr/templates';
import type { TemplateVariable } from '@templr/templates/schemas';
import { templatesForRequest } from './server';

/** Creates a template in the workspace. Not allowed for viewers. */
export async function createTemplateAction(workspaceId: string, input: CreateTemplateInput): Promise<ActionResult<Template>> {
	return await templatesForRequest.create(workspaceId, input);
}

/** Creates a template from an HTML email converted into editable blocks, with a report of what was simplified. Not allowed for viewers. */
export async function importTemplateAction(workspaceId: string, input: ImportTemplateInput): Promise<ActionResult<ImportedTemplate>> {
	return await templatesForRequest.import(workspaceId, input);
}

/** Renames a template, saves its draft document, or both. Not allowed for viewers. */
export async function updateTemplateAction(workspaceId: string, templateId: string, input: UpdateTemplateInput): Promise<ActionResult<Template>> {
	return await templatesForRequest.update(workspaceId, templateId, input);
}

/** Deletes a template with its versions. Not allowed for viewers. */
export async function deleteTemplateAction(workspaceId: string, templateId: string): Promise<ActionResult<DeletedTemplate>> {
	return await templatesForRequest.delete(workspaceId, templateId);
}

/** Publishes the draft as the template's next version. Not allowed for viewers. */
export async function publishTemplateAction(workspaceId: string, templateId: string): Promise<ActionResult<TemplateVersion>> {
	return await templatesForRequest.publish(workspaceId, templateId);
}

/** Renders the saved draft with placeholder values, for the preview. */
export async function previewTemplateAction(workspaceId: string, templateId: string, values?: PreviewValues): Promise<ActionResult<RenderedTemplate>> {
	return await templatesForRequest.preview(workspaceId, templateId, values);
}

/** Lists the variables of the saved draft, those inside its components included, for the editor preview. */
export async function listTemplateVariablesAction(workspaceId: string, templateId: string): Promise<ActionResult<readonly TemplateVariable[]>> {
	return await templatesForRequest.variables(workspaceId, templateId);
}

/** Renders one published version with placeholder values, for the version preview. */
export async function previewVersionAction(workspaceId: string, templateId: string, version: number, values?: PreviewValues): Promise<ActionResult<RenderedTemplate>> {
	return await templatesForRequest.previewVersion(workspaceId, templateId, version, values);
}
