/**
 * `@templr/render`: the template document model of Templr and its rendering
 * to email HTML and plain text. Documents are the TipTap JSON produced by
 * `@react-email/editor`; they are rendered on the server, without a browser.
 * Pure: no database, no storage and no workspace access, so workspace
 * templates (`@templr/templates`) and platform templates share it. Every error
 * is returned as a {@link RenderResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { renderTemplate } from '@templr/render';
 *
 * const result = await renderTemplate({ document, values: { name: 'Jane' } });
 * if (!result.ok) return console.error(result.error.code, result.error.issues);
 * console.log(result.data.html, result.data.text);
 * ```
 *
 * @packageDocumentation
 */

export { RenderError, type RenderErrorCode, type RenderErrorOptions } from './errors';
export {
	applyBrand,
	BRAND_TOKEN_PREFIX,
	BRAND_TOKEN_REFERENCE_PATTERN,
	BRAND_VARIABLE_PREFIX,
	brandTokenNameSchema,
	brandTokenProperties,
	brandTokenReference,
	brandTokenValueSchema,
	brandVariableKeySchema,
	referencedBrandToken,
	resolveBrandText,
	type TemplateBrand,
	type TemplateBrandInput,
	templateBrandSchema,
} from './render/brand';
export { htmlForColorMode, INVERTED_FRAME_FILTER, PREVIEW_COLOR_MODES, type PreviewColorMode } from './render/color-modes';
export { inlineComponents, listComponentIds } from './render/components';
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
} from './render/dark-mode';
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
	templateAttributeValueSchema,
	templateDocumentSchema,
	templateMarkSchema,
	templateNodeSchema,
} from './render/document';
export { ComponentNode, createSocialNode, createTemplateExtensions, createVariableNode, HtmlNode, ImageNode, SocialNode, SpacerNode, type TemplateExtensionOptions } from './render/extensions';
export { EMAIL_FONTS, type EmailFont, webFontsUrl } from './render/fonts';
export { fillHtmlBlocks, sanitizeHtmlBlock, sanitizeHtmlBlocks } from './render/html';
export { templateDocumentJsonSchema, templateDocumentModelSchema, validateTemplateDocument } from './render/model';
export { type RenderedTemplate, type RenderTemplateInput, renderTemplate } from './render/render';
export { BLOCK_DARK_PROPERTIES, COLUMN_STACK_BREAKPOINT } from './render/responsive';
export { savedTemplateDocumentSchema } from './render/saved';
export {
	fillSection,
	MAX_SECTION_TEXT_LENGTH,
	MAX_SECTION_URL_LENGTH,
	SECTION_KEYS,
	SECTIONS,
	type SectionContent,
	type SectionContentInput,
	type SectionDefinition,
	type SectionInput,
	type SectionKey,
	sectionImageSlotSchema,
	sectionInputSchema,
	sectionLinkSlotSchema,
	sectionSlotSchemas,
	sectionTextSlotSchema,
} from './render/sections';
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
	socialIconGap,
	socialIconPath,
	socialLinkSchema,
} from './render/social';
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
	variablesFromText,
} from './render/variables';
export type { RenderFailure, RenderResult, RenderSuccess } from './types';
