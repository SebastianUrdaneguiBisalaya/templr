/**
 * `@templr/templates/schemas`: the Zod schemas of the templates domain, without
 * the database or auth. Safe to import where those must not load, such as
 * Client Components or code that only validates input.
 *
 * @module
 */

export { BLOCK_DARK_PROPERTIES, EMAIL_FONTS } from '@templr/render';
export { htmlForColorMode, INVERTED_FRAME_FILTER, PREVIEW_COLOR_MODES, type PreviewColorMode } from '@templr/render/color-modes';
export {
	DARK_COLOR_NAMES,
	DARK_COLORS_KEY,
	type DarkColorName,
	type DarkColors,
	DEFAULT_DARK_COLORS,
	darkColorSchema,
	darkColorsSchema,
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
	templateAttributeValueSchema,
	templateDocumentSchema,
	templateMarkSchema,
	templateNodeSchema,
} from '@templr/render/document';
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
	socialIconGap,
	socialIconPath,
	socialLinkSchema,
} from '@templr/render/social';
export { templateValuesSchema } from '@templr/render/values';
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
export { MAX_TEMPLATE_SEARCH_LENGTH, type TemplateBrowseQuery, type TemplateListItem, templateBrowseQuerySchema } from './browse/schemas';
export { MAX_IMPORT_HTML_BYTES } from './import/limits';
export { templateEditorUrl } from './manage/editor-url';
export {
	createTemplateInputSchema,
	MAX_TEMPLATE_NAME_LENGTH,
	templateBrandKitIdSchema,
	templateIdSchema,
	templateListQuerySchema,
	templateNameSchema,
	updateTemplateInputSchema,
	type WriteTemplateChanges,
	type WriteTemplateInput,
	writeTemplateChangesSchema,
	writeTemplateInputSchema,
} from './manage/schemas';
export {
	SECTION_PRESET_CATEGORIES,
	SECTION_PRESET_IDS,
	SECTION_PRESET_IMAGE_PATHS,
	SECTION_PRESET_TEXT_KEYS,
	SECTION_PRESETS,
	type SectionPreset,
	type SectionPresetCategory,
	type SectionPresetId,
	type SectionPresetImages,
	type SectionPresetTextKey,
	type SectionPresetTexts,
} from './presets/presets';
export { type TemplateVariableChange, templateVariableChangeSchema } from './variables/schemas';
export { templateVersionListQuerySchema, templateVersionNumberSchema, versionCursorSchema } from './versions/schemas';
