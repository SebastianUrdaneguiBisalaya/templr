/**
 * Zod schemas of the brand kit forms, built with the `t` function so the
 * validation messages shown under the fields are translated, and the
 * conversion between a brand kit and the values of its settings form. The
 * package validates everything again on save.
 *
 * @module
 */

import {
	BRAND_FONT_IDS,
	type BrandKit,
	type BrandKitSettingsInput,
	BUTTON_VARIANTS,
	MAX_BORDER_RADIUS,
	MAX_BRAND_KIT_NAME_LENGTH,
	MAX_BRAND_KIT_URL_LENGTH,
	MAX_CONTENT_WIDTH,
	MAX_LOGO_ALT_LENGTH,
	MAX_LOGO_WIDTH,
	MAX_SPACING,
	MAX_VOICE_LANGUAGE_LENGTH,
	MAX_VOICE_TONE_LENGTH,
	MIN_BORDER_RADIUS,
	MIN_CONTENT_WIDTH,
	MIN_LOGO_WIDTH,
	MIN_SPACING,
} from '@templr/brand-kits/schemas';
import type { Translator } from '@templr/i18n';
import { MAX_SOCIAL_LINKS, SOCIAL_NETWORK_IDS } from '@templr/render/social';
import { z } from 'zod';

/** The width a logo starts with when one is picked. */
export const DEFAULT_LOGO_WIDTH = 120;

const httpUrl = z.url({ protocol: /^https?$/ });

/** Create or rename a brand kit: its name. */
export function brandKitNameFormSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('brandKits.form.nameRequired') })
			.max(MAX_BRAND_KIT_NAME_LENGTH, { error: t('brandKits.form.nameTooLong', { max: MAX_BRAND_KIT_NAME_LENGTH }) }),
	});
}

/** Values of the create brand kit form. */
export type BrandKitNameValues = z.infer<ReturnType<typeof brandKitNameFormSchema>>;

/** The settings form of a brand kit: its name and every setting, empty texts meaning none. */
export function brandKitFormSchema(t: Translator) {
	const color = z.string().regex(/^#[0-9a-f]{6}$/i, { error: t('brandKits.form.invalidColor') });
	const whole = (min: number, max: number) => {
		const error = t('brandKits.form.invalidNumber', { max, min });
		return z.number({ error }).int({ error }).min(min, { error }).max(max, { error });
	};
	const text = (max: number) =>
		z
			.string()
			.trim()
			.max(max, { error: t('brandKits.form.textTooLong', { max }) });
	const optionalUrl = text(MAX_BRAND_KIT_URL_LENGTH).refine(value => value === '' || httpUrl.safeParse(value).success, { error: t('brandKits.form.invalidUrl') });

	return z.object({
		...brandKitNameFormSchema(t).shape,
		button: z.object({ textColor: color, variant: z.enum(BUTTON_VARIANTS) }),
		colors: z.object({
			background: color,
			border: color,
			link: color,
			mutedText: color,
			primary: color,
			secondary: color,
			surface: color,
			text: color,
		}),
		contentWidth: whole(MIN_CONTENT_WIDTH, MAX_CONTENT_WIDTH),
		fonts: z.object({ body: z.enum(BRAND_FONT_IDS), heading: z.enum(BRAND_FONT_IDS) }),
		legal: z.object({ privacyPolicyUrl: optionalUrl, termsUrl: optionalUrl, unsubscribeUrl: text(MAX_BRAND_KIT_URL_LENGTH) }),
		/** The logo; an empty URL means no logo. */
		logo: z.object({ alt: text(MAX_LOGO_ALT_LENGTH), url: optionalUrl, width: whole(MIN_LOGO_WIDTH, MAX_LOGO_WIDTH) }),
		radius: whole(MIN_BORDER_RADIUS, MAX_BORDER_RADIUS),
		socialLinks: z
			.array(z.object({ network: z.enum(SOCIAL_NETWORK_IDS), url: text(MAX_BRAND_KIT_URL_LENGTH).refine(value => httpUrl.safeParse(value).success, { error: t('brandKits.form.invalidUrl') }) }))
			.max(MAX_SOCIAL_LINKS),
		spacing: whole(MIN_SPACING, MAX_SPACING),
		voice: z.object({ language: text(MAX_VOICE_LANGUAGE_LENGTH), tone: text(MAX_VOICE_TONE_LENGTH) }),
	});
}

/** Values of the settings form of a brand kit. */
export type BrandKitFormValues = z.infer<ReturnType<typeof brandKitFormSchema>>;

/**
 * The values of the settings form of a brand kit: `null` texts become empty
 * and a missing logo an empty URL.
 *
 * @param brandKit - The stored brand kit.
 */
export function toBrandKitFormValues(brandKit: BrandKit): BrandKitFormValues {
	const { button, colors, contentWidth, fonts, legal, logo, radius, socialLinks, spacing, voice } = brandKit.settings;
	return {
		button,
		colors,
		contentWidth,
		fonts,
		legal: { privacyPolicyUrl: legal.privacyPolicyUrl ?? '', termsUrl: legal.termsUrl ?? '', unsubscribeUrl: legal.unsubscribeUrl ?? '' },
		logo: logo ?? { alt: '', url: '', width: DEFAULT_LOGO_WIDTH },
		name: brandKit.name,
		radius,
		socialLinks,
		spacing,
		voice: { language: voice.language ?? '', tone: voice.tone ?? '' },
	};
}

/**
 * The settings to save from the form's values: an empty logo URL removes the
 * logo; empty texts are stored as `null` by the package.
 *
 * @param values - The validated form values.
 */
export function toBrandKitSettings(values: BrandKitFormValues): BrandKitSettingsInput {
	const { button, colors, contentWidth, fonts, legal, logo, radius, socialLinks, spacing, voice } = values;
	return { button, colors, contentWidth, fonts, legal, logo: logo.url === '' ? null : logo, radius, socialLinks, spacing, voice };
}
