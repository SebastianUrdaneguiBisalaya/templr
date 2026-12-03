/**
 * The color modes of the template preview. Email clients handle dark mode
 * each in their own way, so the dark modes are approximations:
 *
 * - `light`: the email as it is.
 * - `dark`: the email's own dark styles apply, as in clients that support
 *   `prefers-color-scheme: dark` (e.g. Apple Mail).
 * - `inverted`: the colors are inverted and images kept, as in clients that
 *   darken emails on their own (e.g. the Gmail app, Outlook).
 *
 * Pure string transforms, so the preview runs them in the browser.
 *
 * @module
 */

/** The color modes of the preview, in the order they are offered. */
export const PREVIEW_COLOR_MODES = ['light', 'dark', 'inverted'] as const;

/** A color mode of {@link PREVIEW_COLOR_MODES}. */
export type PreviewColorMode = (typeof PREVIEW_COLOR_MODES)[number];

/**
 * The CSS filter the preview frame needs in the `inverted` mode: it inverts
 * every color while keeping hues. {@link htmlForColorMode} inverts the images
 * back, so they show as they are.
 */
export const INVERTED_FRAME_FILTER = 'invert(1) hue-rotate(180deg)';

/** A `prefers-color-scheme` media feature, in any spacing and case. */
const COLOR_SCHEME_FEATURE = /\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi;

/** A media feature that always matches, and one that never does, valid in any media query. */
const ALWAYS = '(min-width: 0px)';
const NEVER = '(max-width: -1px)';

/** The closing `</head>` tag, where the preview styles go. */
const HEAD_END = /<\/head\s*>/i;

/** Adds a style sheet at the end of the `<head>`, or at the start of a document without one. */
function addStyle(html: string, css: string): string {
	const style = `<style data-templr-preview>${css}</style>`;
	return HEAD_END.test(html) ? html.replace(HEAD_END, match => `${style}${match}`) : `${style}${html}`;
}

/**
 * Fixes the `prefers-color-scheme` of the email to one scheme, whatever the
 * viewer's system uses: its media features for that scheme always match and
 * the others never do.
 */
function fixScheme(html: string, scheme: 'dark' | 'light'): string {
	return html.replace(COLOR_SCHEME_FEATURE, (_, feature: string) => (feature.toLowerCase() === scheme ? ALWAYS : NEVER));
}

/**
 * The HTML of a rendered email as the preview shows it in a color mode. Every
 * mode fixes the color scheme, so the preview does not follow the viewer's
 * system (a system in dark mode would otherwise apply the email's dark styles
 * in the light preview).
 *
 * @example
 * ```ts
 * htmlForColorMode('<style>@media (prefers-color-scheme: dark) { a { color: #fff } }</style>', 'dark');
 * // '<style>@media (min-width: 0px) { a { color: #fff } }</style>'
 * ```
 *
 * @param html - The rendered email.
 * @param mode - The color mode.
 * @returns For `light`, the email with its light styles: its
 * `prefers-color-scheme: dark` styles never apply. For `dark`, the email with
 * its `prefers-color-scheme: dark` styles always applied and its light-only
 * styles never, and a dark color scheme when it declares support for one. For
 * `inverted`, the light email with its images inverted back (clients that
 * invert colors ignore the dark styles): show it in a frame filtered with
 * {@link INVERTED_FRAME_FILTER}.
 */
export function htmlForColorMode(html: string, mode: PreviewColorMode): string {
	if (mode === 'light') return addStyle(fixScheme(html, 'light'), ':root{color-scheme:light}');
	if (mode === 'inverted') return addStyle(fixScheme(html, 'light'), `:root{color-scheme:light}img{filter:${INVERTED_FRAME_FILTER}}`);
	const dark = fixScheme(html, 'dark');
	const supportsDark = /<meta[^>]+name=["']?(?:color-scheme|supported-color-schemes)["']?[^>]*content=["'][^"']*\bdark\b/i.test(html);
	return supportsDark ? addStyle(dark, ':root{color-scheme:dark}') : dark;
}
