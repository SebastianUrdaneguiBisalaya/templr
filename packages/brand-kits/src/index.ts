/**
 * `@templr/brand-kits`: the brand kits of each workspace. A brand kit holds
 * the color tokens, fonts, border radius, button style, content width and
 * spacing; the logo and social links; the legal links; and an optional voice
 * for the AI. A workspace can have several, and one of them is its default.
 * Every operation checks the caller's workspace access with the template
 * roles and returns a {@link BrandKitsResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { createBrandKit } from '@templr/brand-kits';
 *
 * const created = await createBrandKit(session.data.user.id, params.workspaceId, { name: 'Acme' });
 * if (!created.ok) return toResponse(created.error); // 404 / 403 / 400
 * ```
 *
 * @packageDocumentation
 */

export { BrandKitsError, type BrandKitsErrorCode, type BrandKitsFailure, type BrandKitsResult } from './errors';
export { createBrandKit, deleteBrandKit, getBrandKit, listBrandKits, readBrandKits, setDefaultBrandKit, updateBrandKit } from './manage/manage';
export { BRAND_KIT_PERMISSIONS, type BrandKitOperation, fromAuthError } from './manage/permissions';
export {
	BRAND_COLOR_NAMES,
	BRAND_FONT_IDS,
	BRAND_FONTS,
	type BrandColorName,
	type BrandFont,
	type BrandKit,
	type BrandKitSettings,
	type BrandKitSettingsInput,
	type BrandKitSummary,
	BUTTON_VARIANTS,
	type ButtonVariant,
	brandColorSchema,
	brandKitIdSchema,
	brandKitNameSchema,
	brandKitSettingsSchema,
	brandSocialLinkSchema,
	type CreateBrandKitInput,
	createBrandKitInputSchema,
	DEFAULT_BRAND_KIT_SETTINGS,
	MAX_BRAND_KIT_NAME_LENGTH,
	type UpdateBrandKitInput,
	updateBrandKitInputSchema,
} from './manage/schemas';
export { type BrandKitRepository, type BrandKitService, type BrandKitServiceDeps, brandKitService, type DeletedBrandKit } from './manage/service';
export { brandKitExists, readTemplateBrand } from './tokens/read';
export {
	BRAND_KIT_VARIABLES,
	BRAND_TOKENS,
	type BrandKitVariable,
	type BrandTokenDefinition,
	type BrandTokenKind,
	type BrandTokenName,
	brandKitTokens,
	toTemplateBrand,
} from './tokens/tokens';
