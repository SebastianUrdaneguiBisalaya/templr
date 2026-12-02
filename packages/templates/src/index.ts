/**
 * `@templr/templates`: the email templates domain of Templr. Template
 * documents are the TipTap JSON produced by `@react-email/editor`, rendered to
 * email HTML and plain text on the server, without a browser. Every error is
 * returned as a {@link TemplatesResult}; nothing is thrown. Templates are
 * stored per workspace; every operation checks the caller's workspace access.
 *
 * @example
 * ```ts
 * const created = await createTemplate(session.data.user.id, params.workspaceId, { document, name: 'Welcome' });
 * if (!created.ok) return toResponse(created.error); // 404 / 403 / 400
 *
 * import { createTemplate, renderTemplate } from '@templr/templates';
 *
 * const result = await renderTemplate({ document, values: { name: 'Jane' } });
 * if (!result.ok) return console.error(result.error.code, result.error.issues);
 * console.log(result.data.html, result.data.text);
 * ```
 *
 * @packageDocumentation
 */

export { browseTemplates } from './browse/browse';
export { MAX_TEMPLATE_SEARCH_LENGTH, namePattern, type TemplateBrowseQuery, type TemplateListItem, templateBrowseQuerySchema } from './browse/schemas';
export { TemplatesError, type TemplatesErrorCode, type TemplatesErrorOptions } from './errors';
export {
	createTemplate,
	type DeletedTemplate,
	deleteTemplate,
	getTemplate,
	listTemplates,
	readTemplate,
	readTemplates,
	updateTemplate,
} from './manage/manage';
export { fromAuthError, TEMPLATE_PERMISSIONS, type TemplateOperation } from './manage/permissions';
export {
	type CreateTemplateInput,
	createTemplateInputSchema,
	MAX_TEMPLATE_NAME_LENGTH,
	savedTemplateDocumentSchema,
	type Template,
	type TemplateSummary,
	templateIdSchema,
	templateListQuerySchema,
	templateNameSchema,
	type UpdateTemplateInput,
	updateTemplateInputSchema,
} from './manage/schemas';
export { inlineComponents, listComponentIds } from './render/components';
export {
	BLANK_TEMPLATE_DOCUMENT,
	COMPONENT_NODE_TYPE,
	countInvalidSpacers,
	countOversizedHtmlBlocks,
	DEFAULT_SPACER_HEIGHT,
	HTML_NODE_TYPE,
	htmlBlockBytes,
	htmlOf,
	MAX_HTML_BLOCK_BYTES,
	MAX_SPACER_HEIGHT,
	MIN_SPACER_HEIGHT,
	parseEditorDocument,
	SPACER_NODE_TYPE,
	spacerHeightSchema,
	type TemplateDocument,
	type TemplateNode,
	templateDocumentSchema,
	templateMarkSchema,
	templateNodeSchema,
} from './render/document';
export { ComponentNode, createTemplateExtensions, createVariableNode, HtmlNode, ImageNode, SpacerNode } from './render/extensions';
export { fillHtmlBlocks, sanitizeHtmlBlock, sanitizeHtmlBlocks } from './render/html';
export { type RenderedTemplate, type RenderTemplateInput, renderTemplate } from './render/render';
export { resolveComponents } from './render/resolve';
export { listWorkspaceTemplateVariables, renderDraftTemplate, renderPublishedTemplate, renderWorkspaceTemplate, renderWorkspaceTemplateVersion } from './render/stored';
export { parseTemplateValues, type TemplateValues, templateValuesSchema } from './render/values';
export {
	listHtmlVariableKeys,
	listInvalidVariableKeys,
	listTemplateVariables,
	listTemplateVariableUsages,
	TEMPLATE_VARIABLE_KEY_PATTERN,
	TEMPLATE_VARIABLE_TEXT_PATTERN,
	type TemplateVariable,
	type TemplateVariableUsage,
	templateVariableKeySchema,
} from './render/variables';
export type { TemplatesFailure, TemplatesResult, TemplatesSuccess } from './types';
export { type ChangedTemplateVariable, changeTemplateVariable } from './variables/change';
export { type TemplateVariableChange, templateVariableChangeSchema } from './variables/schemas';
export { updateTemplateVariable } from './variables/update';
export {
	nextVersionNumber,
	type TemplateVersion,
	type TemplateVersionListQuery,
	type TemplateVersionSummary,
	templateVersionListQuerySchema,
	toTemplateVersion,
	versionCursorSchema,
} from './versions/schemas';
export { getTemplateVersion, listTemplateVersions, publishTemplate, readPublishedTemplates, readPublishedVersion } from './versions/versions';
