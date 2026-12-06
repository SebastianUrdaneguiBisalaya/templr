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

export { inlineComponents, listComponentIds } from '@templr/render/components';
export {
	addDarkMode,
	DARK_COLOR_NAMES,
	DARK_COLORS_KEY,
	type DarkColorName,
	type DarkColors,
	DEFAULT_DARK_COLORS,
	darkColorSchema,
	darkColorsSchema,
	darkModeCss,
	GLOBAL_CONTENT_NODE_TYPE,
	globalContentDataSchema,
	parseDarkColors,
} from '@templr/render/dark-mode';
export {
	BLANK_TEMPLATE_DOCUMENT,
	COMPONENT_NODE_TYPE,
	CONTAINER_BLOCK_NODE_TYPE,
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
} from '@templr/render/document';
export { ComponentNode, createSocialNode, createTemplateExtensions, createVariableNode, HtmlNode, ImageNode, SocialNode, SpacerNode, type TemplateExtensionOptions } from '@templr/render/extensions';
export { fillHtmlBlocks, sanitizeHtmlBlock, sanitizeHtmlBlocks } from '@templr/render/html';
export { templateDocumentJsonSchema, templateDocumentModelSchema, validateTemplateDocument } from '@templr/render/model';
export { savedTemplateDocumentSchema } from '@templr/render/saved';
export {
	countInvalidSocialBlocks,
	MAX_SOCIAL_ICON_SIZE,
	MAX_SOCIAL_LINKS,
	MIN_SOCIAL_ICON_SIZE,
	SOCIAL_ICON_FILE_SIZE,
	SOCIAL_ICON_STYLES,
	SOCIAL_ICONS_PATH,
	SOCIAL_NETWORK_IDS,
	SOCIAL_NETWORKS,
	SOCIAL_NODE_TYPE,
	type SocialAttributes,
	type SocialIconStyle,
	type SocialLink,
	type SocialNetwork,
	socialAttributesSchema,
	socialIconPath,
	socialLinkSchema,
} from '@templr/render/social';
export { parseTemplateValues, type TemplateValues, templateValuesSchema } from '@templr/render/values';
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
} from '@templr/render/variables';
export { browseTemplates } from './browse/browse';
export { MAX_TEMPLATE_SEARCH_LENGTH, namePattern, type TemplateBrowseQuery, type TemplateListItem, templateBrowseQuerySchema } from './browse/schemas';
export { TemplatesError, type TemplatesErrorCode, type TemplatesErrorOptions } from './errors';
export { type ConvertedHtmlEmail, convertHtmlEmail, type HtmlImportReport } from './import/convert';
export { type ImportedTemplate, type ImportTemplateInput, importTemplate, importTemplateInputSchema } from './import/import';
export { MAX_IMPORT_HTML_BYTES } from './import/limits';
export { templateEditorUrl } from './manage/editor-url';
export {
	createTemplate,
	type DeletedTemplate,
	deleteTemplate,
	getTemplate,
	insertTemplate,
	listTemplates,
	readTemplate,
	readTemplates,
	saveTemplate,
	updateTemplate,
} from './manage/manage';
export { fromAuthError, TEMPLATE_PERMISSIONS, type TemplateOperation } from './manage/permissions';
export {
	type CreateTemplateInput,
	createTemplateInputSchema,
	MAX_TEMPLATE_NAME_LENGTH,
	type Template,
	type TemplateSummary,
	templateBrandKitIdSchema,
	templateIdSchema,
	templateListQuerySchema,
	templateNameSchema,
	type UpdateTemplateInput,
	updateTemplateInputSchema,
	type WriteTemplateChanges,
	type WriteTemplateInput,
	writeTemplateChangesSchema,
	writeTemplateInputSchema,
} from './manage/schemas';
export { type RenderedTemplate, type RenderTemplateInput, renderTemplate } from './render/render';
export { resolveComponents } from './render/resolve';
export { listWorkspaceTemplateVariables, renderDraftTemplate, renderPublishedTemplate, renderWorkspaceTemplate, renderWorkspaceTemplateVersion } from './render/stored';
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
