/**
 * `@templr/brand-kits/tokens`: the tokens a template can reference, by name,
 * and the brand a brand kit renders a template with
 * (`@templr/render`'s `TemplateBrand`). Pure, so the editor shows the same
 * token values the render applies.
 *
 * @module
 */

import type { TemplateBrand } from '@templr/render/brand';
import { BRAND_FONTS, type BrandKitSettings } from '../manage/schemas';

/** What a token holds, which decides where the editor offers it. */
export type BrandTokenKind = 'color' | 'font' | 'size';

/** A token a template can reference. */
export interface BrandTokenDefinition {
	readonly kind: BrandTokenKind;
	/** The name of the token: `var(--brand-<name>)`. */
	readonly name: string;
}

/** Every token of a brand kit, in the order the editor offers them. */
export const BRAND_TOKENS = [
	{ kind: 'color', name: 'primary' },
	{ kind: 'color', name: 'secondary' },
	{ kind: 'color', name: 'background' },
	{ kind: 'color', name: 'surface' },
	{ kind: 'color', name: 'text' },
	{ kind: 'color', name: 'muted-text' },
	{ kind: 'color', name: 'link' },
	{ kind: 'color', name: 'border' },
	{ kind: 'color', name: 'button-background' },
	{ kind: 'color', name: 'button-text' },
	{ kind: 'font', name: 'font-heading' },
	{ kind: 'font', name: 'font-body' },
	{ kind: 'size', name: 'radius' },
	{ kind: 'size', name: 'spacing' },
	{ kind: 'size', name: 'content-width' },
] as const satisfies readonly BrandTokenDefinition[];

/** A token name of {@link BRAND_TOKENS}. */
export type BrandTokenName = (typeof BRAND_TOKENS)[number]['name'];

/** The variables a brand kit fills in: its legal links. */
export const BRAND_KIT_VARIABLES = ['brand_unsubscribe_url', 'brand_privacy_url', 'brand_terms_url'] as const;

/** A variable of {@link BRAND_KIT_VARIABLES}. */
export type BrandKitVariable = (typeof BRAND_KIT_VARIABLES)[number];

/** A size in pixels, as CSS. */
const px = (value: number) => `${value}px`;

/**
 * The value of every token of a brand kit. Outlined buttons have a
 * transparent background and the primary color as their text; filled ones
 * the primary color as their background.
 *
 * @param settings - The settings of the brand kit.
 */
export function brandKitTokens(settings: BrandKitSettings): Readonly<Record<BrandTokenName, string>> {
	const { button, colors } = settings;
	const filled = button.variant === 'filled';
	return {
		background: colors.background,
		border: colors.border,
		'button-background': filled ? colors.primary : 'transparent',
		'button-text': filled ? button.textColor : colors.primary,
		'content-width': px(settings.contentWidth),
		'font-body': BRAND_FONTS[settings.fonts.body].stack,
		'font-heading': BRAND_FONTS[settings.fonts.heading].stack,
		link: colors.link,
		'muted-text': colors.mutedText,
		primary: colors.primary,
		radius: px(settings.radius),
		secondary: colors.secondary,
		spacing: px(settings.spacing),
		surface: colors.surface,
		text: colors.text,
	};
}

/**
 * The brand a template renders with under a brand kit: its token values, its
 * legal links as variables (only those set) and its social links.
 *
 * @example
 * ```ts
 * await renderTemplate({ brand: toTemplateBrand(kit.settings), document });
 * ```
 *
 * @param settings - The settings of the brand kit.
 */
export function toTemplateBrand(settings: BrandKitSettings): TemplateBrand {
	const legal: Readonly<Record<BrandKitVariable, string | null>> = {
		brand_privacy_url: settings.legal.privacyPolicyUrl,
		brand_terms_url: settings.legal.termsUrl,
		brand_unsubscribe_url: settings.legal.unsubscribeUrl,
	};
	return {
		socialLinks: settings.socialLinks.map(link => ({ ...link })),
		tokens: { ...brandKitTokens(settings) },
		variables: Object.fromEntries(Object.entries(legal).filter((entry): entry is [string, string] => entry[1] !== null)),
	};
}
