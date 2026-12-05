/**
 * `@templr/brand-kits/schemas`: the brand kit settings (tokens, identity,
 * legal links and voice) and the validation of inputs and stored rows. Pure,
 * without the database or auth, so the web app's forms can import it and it
 * can be tested on its own.
 *
 * @module
 */

import type { brandKits } from '@templr/database/schema';
import { MAX_SOCIAL_LINKS, SOCIAL_NETWORK_IDS } from '@templr/render/social';
import { z } from 'zod';
import { BrandKitsError, type BrandKitsResult, failure, fromZodError, success } from '../errors';

/** The longest brand kit name accepted. */
export const MAX_BRAND_KIT_NAME_LENGTH = 200;

/** The longest URL accepted, in characters. */
export const MAX_BRAND_KIT_URL_LENGTH = 2048;

/** The longest logo alt text accepted. */
export const MAX_LOGO_ALT_LENGTH = 200;

/** The longest tone of voice accepted: instructions for the AI. */
export const MAX_VOICE_TONE_LENGTH = 2000;

/** The longest language of the voice accepted, e.g. `Spanish (Peru)`. */
export const MAX_VOICE_LANGUAGE_LENGTH = 100;

/** The smallest and largest border radius, in pixels. */
export const MIN_BORDER_RADIUS = 0;
export const MAX_BORDER_RADIUS = 48;

/** The narrowest and widest content, in pixels. */
export const MIN_CONTENT_WIDTH = 320;
export const MAX_CONTENT_WIDTH = 800;

/** The smallest and largest spacing between blocks, in pixels. */
export const MIN_SPACING = 0;
export const MAX_SPACING = 64;

/** The narrowest and widest logo, in pixels. */
export const MIN_LOGO_WIDTH = 16;
export const MAX_LOGO_WIDTH = 600;

/** A brand kit name: trimmed, not empty. */
export const brandKitNameSchema = z.string().trim().min(1).max(MAX_BRAND_KIT_NAME_LENGTH);

/** A brand kit id. Anything else is reported as `not_found`. */
export const brandKitIdSchema = z.uuid();

/** A color: hex `#rrggbb`, stored in lower case. */
export const brandColorSchema = z
	.string()
	.regex(/^#[0-9a-f]{6}$/i, { error: 'Use a hex color, #rrggbb.' })
	.transform(color => color.toLowerCase());

/** The color tokens of a brand kit, in the order the settings page shows them. */
export const BRAND_COLOR_NAMES = ['primary', 'secondary', 'background', 'surface', 'text', 'mutedText', 'link', 'border'] as const;

/** A color token of {@link BRAND_COLOR_NAMES}. */
export type BrandColorName = (typeof BRAND_COLOR_NAMES)[number];

/**
 * The fonts a brand kit can use, with their CSS font stacks: fonts every
 * email client shows, each with fallbacks.
 */
export const BRAND_FONTS = {
	arial: { label: 'Arial', stack: 'Arial, Helvetica, sans-serif' },
	courierNew: { label: 'Courier New', stack: "'Courier New', Courier, monospace" },
	georgia: { label: 'Georgia', stack: "Georgia, 'Times New Roman', serif" },
	helvetica: { label: 'Helvetica', stack: 'Helvetica, Arial, sans-serif' },
	palatino: { label: 'Palatino', stack: "'Palatino Linotype', Palatino, 'Book Antiqua', serif" },
	tahoma: { label: 'Tahoma', stack: 'Tahoma, Verdana, sans-serif' },
	timesNewRoman: { label: 'Times New Roman', stack: "'Times New Roman', Times, serif" },
	trebuchetMs: { label: 'Trebuchet MS', stack: "'Trebuchet MS', Helvetica, sans-serif" },
	verdana: { label: 'Verdana', stack: 'Verdana, Geneva, sans-serif' },
} as const;

/** A font of {@link BRAND_FONTS}. */
export type BrandFont = keyof typeof BRAND_FONTS;

/** Every font id, in the order of {@link BRAND_FONTS}. */
export const BRAND_FONT_IDS = Object.keys(BRAND_FONTS) as [BrandFont, ...BrandFont[]]; // `Object.keys` loses the key type; the record is a literal, so the keys are exactly these.

/** How buttons look: filled with the primary color, or outlined with it. */
export const BUTTON_VARIANTS = ['filled', 'outline'] as const;

/** A button look of {@link BUTTON_VARIANTS}. */
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

/** An `http` or `https` URL. */
const urlSchema = z.url({ protocol: /^https?$/ }).max(MAX_BRAND_KIT_URL_LENGTH);

/** Optional text: trimmed, with an empty value stored as `null`. */
function optionalText<T extends z.ZodType<string | null, string | null>>(schema: T) {
	return z
		.string()
		.trim()
		.transform(value => (value === '' ? null : value))
		.pipe(schema)
		.nullable();
}

/** An optional URL; empty means none. */
const optionalUrlSchema = optionalText(urlSchema.nullable());

const colorsSchema = z.strictObject({
	background: brandColorSchema,
	border: brandColorSchema,
	link: brandColorSchema,
	mutedText: brandColorSchema,
	primary: brandColorSchema,
	secondary: brandColorSchema,
	surface: brandColorSchema,
	text: brandColorSchema,
});

const fontsSchema = z.strictObject({
	body: z.enum(BRAND_FONT_IDS),
	heading: z.enum(BRAND_FONT_IDS),
});

const buttonSchema = z.strictObject({
	/** The color of the button's text; outlined buttons use the primary color instead. */
	textColor: brandColorSchema,
	variant: z.enum(BUTTON_VARIANTS),
});

/** The logo: an image URL (e.g. an asset of the workspace), its alt text and its width in pixels. */
const logoSchema = z.strictObject({
	alt: z.string().trim().max(MAX_LOGO_ALT_LENGTH),
	url: urlSchema,
	width: z.int().min(MIN_LOGO_WIDTH).max(MAX_LOGO_WIDTH),
});

/** A social profile: a network and its URL. */
export const brandSocialLinkSchema = z.strictObject({
	network: z.enum(SOCIAL_NETWORK_IDS),
	url: urlSchema,
});

/**
 * The legal links, saved once and reused by every email. The unsubscribe
 * link may also be the merge tag of the user's email provider (e.g.
 * `{{unsubscribe_url}}` or `*|UNSUB|*`), since Templr does not send emails.
 */
const legalSchema = z.strictObject({
	privacyPolicyUrl: optionalUrlSchema,
	termsUrl: optionalUrlSchema,
	unsubscribeUrl: optionalText(z.string().max(MAX_BRAND_KIT_URL_LENGTH).nullable()),
});

/** The voice: tone and language, used as instructions for the AI. Each is optional. */
const voiceSchema = z.strictObject({
	language: optionalText(z.string().max(MAX_VOICE_LANGUAGE_LENGTH).nullable()),
	tone: optionalText(z.string().max(MAX_VOICE_TONE_LENGTH).nullable()),
});

/** The default of each section: a neutral palette with Arial. */
const SECTION_DEFAULTS = {
	button: { textColor: '#ffffff', variant: 'filled' },
	colors: {
		background: '#f4f4f5',
		border: '#e4e4e7',
		link: '#2563eb',
		mutedText: '#71717a',
		primary: '#18181b',
		secondary: '#52525b',
		surface: '#ffffff',
		text: '#18181b',
	},
	contentWidth: 600,
	fonts: { body: 'arial', heading: 'arial' },
	legal: { privacyPolicyUrl: null, termsUrl: null, unsubscribeUrl: null },
	radius: 6,
	spacing: 24,
	voice: { language: null, tone: null },
} as const;

/**
 * The settings of a brand kit: color tokens, fonts, border radius, button
 * style, content width and spacing; the logo and social links; the legal
 * links; and the voice. Every missing section takes its default.
 */
export const brandKitSettingsSchema = z.strictObject({
	button: buttonSchema.prefault(() => SECTION_DEFAULTS.button),
	colors: colorsSchema.prefault(() => SECTION_DEFAULTS.colors),
	/** The width of the email's content, in pixels. */
	contentWidth: z.int().min(MIN_CONTENT_WIDTH).max(MAX_CONTENT_WIDTH).default(SECTION_DEFAULTS.contentWidth),
	fonts: fontsSchema.prefault(() => SECTION_DEFAULTS.fonts),
	legal: legalSchema.prefault(() => SECTION_DEFAULTS.legal),
	logo: logoSchema.nullable().default(null),
	/** The border radius of buttons, images and boxes, in pixels. */
	radius: z.int().min(MIN_BORDER_RADIUS).max(MAX_BORDER_RADIUS).default(SECTION_DEFAULTS.radius),
	socialLinks: z
		.array(brandSocialLinkSchema)
		.max(MAX_SOCIAL_LINKS)
		.default(() => []),
	/** The space between blocks, in pixels. */
	spacing: z.int().min(MIN_SPACING).max(MAX_SPACING).default(SECTION_DEFAULTS.spacing),
	voice: voiceSchema.prefault(() => SECTION_DEFAULTS.voice),
});

/** The settings of a brand kit, as validated. */
export type BrandKitSettings = z.output<typeof brandKitSettingsSchema>;

/** The settings of a new brand kit: a neutral palette with Arial, until the user changes them. */
export const DEFAULT_BRAND_KIT_SETTINGS: BrandKitSettings = brandKitSettingsSchema.parse({});

/** The settings of a brand kit to save; missing sections take their defaults. */
export type BrandKitSettingsInput = z.input<typeof brandKitSettingsSchema>;

/** The fields of a new brand kit; without settings it starts with {@link DEFAULT_BRAND_KIT_SETTINGS}. */
export const createBrandKitInputSchema = z.object({
	name: brandKitNameSchema,
	settings: brandKitSettingsSchema.prefault({}),
});

/** The fields of a brand kit update; at least one is required. The settings are replaced as a whole. */
export const updateBrandKitInputSchema = z
	.object({
		name: brandKitNameSchema.optional(),
		settings: brandKitSettingsSchema.optional(),
	})
	.refine(input => input.name !== undefined || input.settings !== undefined, { message: 'Nothing to update.' });

/** The fields of a new brand kit. */
export type CreateBrandKitInput = z.input<typeof createBrandKitInputSchema>;

/** The fields of a brand kit update. */
export type UpdateBrandKitInput = z.input<typeof updateBrandKitInputSchema>;

/** A brand kit without its settings, as listed. */
export interface BrandKitSummary {
	readonly createdAt: Date;
	readonly id: string;
	/** Whether it is the workspace's default brand kit. */
	readonly isDefault: boolean;
	readonly name: string;
	readonly updatedAt: Date;
	readonly workspaceId: string;
}

/** A brand kit with its validated settings. */
export interface BrandKit extends BrandKitSummary {
	readonly settings: BrandKitSettings;
}

/** A `brand_kits` row as read from the database; `settings` is untyped JSON. */
export type BrandKitRow = typeof brandKits.$inferSelect;

/**
 * Validates the input of a new brand kit; every problem is reported as `invalid_input`.
 *
 * @param input - The raw input.
 */
export function parseCreateBrandKitInput(input: CreateBrandKitInput): BrandKitsResult<z.output<typeof createBrandKitInputSchema>> {
	const parsed = createBrandKitInputSchema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure(fromZodError('invalid_input', 'The brand kit is invalid.', parsed.error));
}

/**
 * Validates the input of a brand kit update, reported like {@link parseCreateBrandKitInput}.
 *
 * @param input - The raw input.
 */
export function parseUpdateBrandKitInput(input: UpdateBrandKitInput): BrandKitsResult<z.output<typeof updateBrandKitInputSchema>> {
	const parsed = updateBrandKitInputSchema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure(fromZodError('invalid_input', 'The brand kit is invalid.', parsed.error));
}

/**
 * Validates a brand kit id; malformed ids are reported as `not_found`, so
 * they look the same as missing brand kits.
 *
 * @param id - The id from the request.
 */
export function parseBrandKitId(id: string): BrandKitsResult<string> {
	const parsed = brandKitIdSchema.safeParse(id);
	return parsed.success ? success(parsed.data) : failure(new BrandKitsError('not_found', 'Brand kit not found.'));
}

/**
 * Validates a stored row, so corrupted settings never leave the package.
 * Sections added to the schema after the row was saved take their defaults.
 *
 * @param row - The row as read from the database.
 * @returns The brand kit, or `invalid_settings` when the stored settings do not match the schema.
 */
export function toBrandKit(row: BrandKitRow): BrandKitsResult<BrandKit> {
	const settings = brandKitSettingsSchema.safeParse(row.settings);
	if (!settings.success) return failure(fromZodError('invalid_settings', 'The stored brand kit settings are invalid.', settings.error));
	return success({ ...row, settings: settings.data });
}
