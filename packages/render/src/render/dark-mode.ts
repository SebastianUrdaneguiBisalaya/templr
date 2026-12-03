/**
 * Optional dark mode colors of a template: the background, text, links and
 * buttons the email uses in dark mode. They are stored in the document's
 * global content (the node `@react-email/editor` keeps the email styles in),
 * under {@link DARK_COLORS_KEY}. When any is set, the rendered HTML declares
 * dark support (`color-scheme` meta tags) and adds the rules in a
 * `@media (prefers-color-scheme: dark)` block, and again with the
 * `[data-ogsc]` / `[data-ogsb]` selectors Outlook.com sets in dark mode.
 * Templates without them render as before. Pure, so the editor and the server
 * share it.
 *
 * @module
 */

import { z } from 'zod';
import type { TemplateDocument } from './document';

/** The node type that holds the email's global content (styles, theme and the dark colors). */
export const GLOBAL_CONTENT_NODE_TYPE = 'globalContent';

/** The key of the dark colors in the global content. */
export const DARK_COLORS_KEY = 'darkColors';

/** The colors a template can set for dark mode, in the order the editor offers them. */
export const DARK_COLOR_NAMES = ['background', 'text', 'link', 'buttonBackground', 'buttonText'] as const;

/** A color of {@link DARK_COLOR_NAMES}. */
export type DarkColorName = (typeof DARK_COLOR_NAMES)[number];

/** The color a dark color starts at when it is set in the editor. */
export const DEFAULT_DARK_COLORS: Readonly<Record<DarkColorName, string>> = {
	background: '#121212',
	buttonBackground: '#e5e5e5',
	buttonText: '#121212',
	link: '#7ab7ff',
	text: '#e5e5e5',
};

/** A hex color, `#rrggbb`: the only form allowed, since it goes into a style sheet. */
export const darkColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i, { error: 'Use a hex color, #rrggbb.' });

/** The dark colors of a template; each is optional, and none means no dark mode rules. */
export const darkColorsSchema = z.strictObject({
	background: darkColorSchema.optional(),
	buttonBackground: darkColorSchema.optional(),
	buttonText: darkColorSchema.optional(),
	link: darkColorSchema.optional(),
	text: darkColorSchema.optional(),
});

/** The dark colors of a template. */
export type DarkColors = z.output<typeof darkColorsSchema>;

/** The data of the global content node: the email styles of `@react-email/editor`, kept as they are, and the dark colors. */
export const globalContentDataSchema = z.looseObject({ [DARK_COLORS_KEY]: darkColorsSchema.default({}) });

/** The text elements whose color the dark text color sets; links and buttons have their own. */
const TEXT_SELECTORS = ['body', 'td', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'span'];
/** The email background: the body, the cell that holds the content and the email container (the 600 px box) inside it. */
const BACKGROUND_SELECTORS = ['body', 'body > table > tbody > tr > td', 'body > table > tbody > tr > td > table'];
/** The links, but not the buttons, which are links too. */
const LINK_SELECTORS = ['a', 'a span'];
/** The buttons (`a.button`) and their text. */
const BUTTON_SELECTORS = ['a.button'];
const BUTTON_TEXT_SELECTORS = ['a.button', 'a.button span'];

/**
 * The dark colors stored in a document, `{}` when it has none.
 *
 * @param document - A template document.
 * @returns The colors, or a Zod error when they are not valid.
 */
export function parseDarkColors(document: TemplateDocument) {
	const global = document.content.find(node => node.type === GLOBAL_CONTENT_NODE_TYPE);
	const data = globalContentDataSchema.safeParse(global?.attrs?.data ?? {});
	return data.success ? { data: data.data[DARK_COLORS_KEY], success: true as const } : data; // `as const` keeps `success` a literal, so callers can narrow on it.
}

/** A CSS rule with `!important` declarations, to win over inline styles; `''` without a value. */
function rule(selectors: readonly string[], prefix: string, properties: readonly string[], value: string | undefined): string {
	if (value === undefined) return '';
	return `${selectors.map(selector => `${prefix}${selector}`).join(',')}{${properties.map(property => `${property}:${value} !important`).join(';')}}`;
}

/** The background rules of the colors. */
function backgroundRules(colors: DarkColors, prefix = ''): string {
	return rule(BACKGROUND_SELECTORS, prefix, ['background-color'], colors.background) + rule(BUTTON_SELECTORS, prefix, ['background-color'], colors.buttonBackground);
}

/** The text rules of the colors; later rules win: links over text, button text over links. */
function textRules(colors: DarkColors, prefix = ''): string {
	return (
		rule(TEXT_SELECTORS, prefix, ['color'], colors.text) +
		rule(LINK_SELECTORS, prefix, ['color'], colors.link) +
		// Buttons also set `-webkit-text-fill-color`, which Apple Mail paints over `color`.
		rule(BUTTON_TEXT_SELECTORS, prefix, ['color', '-webkit-text-fill-color'], colors.buttonText)
	);
}

/**
 * The style sheet of the dark colors, or `''` when none is set.
 *
 * @example
 * ```ts
 * darkModeCss({ background: '#121212' });
 * // ':root{color-scheme:light dark;supported-color-schemes:light dark}@media (prefers-color-scheme: dark){body,…{background-color:#121212 !important}}[data-ogsb] body,…'
 * ```
 *
 * @param colors - The dark colors.
 */
export function darkModeCss(colors: DarkColors): string {
	if (DARK_COLOR_NAMES.every(name => colors[name] === undefined)) return '';
	// Outlook.com marks the elements it darkens with `data-ogsc` (text) and `data-ogsb` (background).
	return `:root{color-scheme:light dark;supported-color-schemes:light dark}@media (prefers-color-scheme: dark){${backgroundRules(colors)}${textRules(colors)}}${textRules(colors, '[data-ogsc] ')}${backgroundRules(colors, '[data-ogsb] ')}`;
}

/** The closing `</head>` tag, where the dark mode tags go. */
const HEAD_END = /<\/head\s*>/i;

/**
 * Adds the dark mode tags of the colors to a rendered email: the
 * `color-scheme` and `supported-color-schemes` meta tags and the style sheet
 * of {@link darkModeCss}, at the end of the `<head>`. Returns the email as it
 * is when no color is set.
 *
 * @param html - The rendered email.
 * @param colors - The dark colors.
 */
export function addDarkMode(html: string, colors: DarkColors): string {
	const css = darkModeCss(colors);
	if (css === '') return html;
	const tags = `<meta name="color-scheme" content="light dark"/><meta name="supported-color-schemes" content="light dark"/><style>${css}</style>`;
	return HEAD_END.test(html) ? html.replace(HEAD_END, match => `${tags}${match}`) : `${tags}${html}`;
}
