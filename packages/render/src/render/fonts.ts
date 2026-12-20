/**
 * The web fonts a template may use. An email that names one of them loads it
 * from Google Fonts; clients that do not load web fonts (Gmail, Outlook) show
 * the fallback of the stack. Pure, so the editor and the server share it.
 *
 * @module
 */

import type { TemplateDocument, TemplateNode } from './document';

/** A font the editor offers: its name, its stack with fallbacks and, for web fonts, its Google Fonts family. */
export interface EmailFont {
	/** The `family` parameter of the Google Fonts `css2` API; `null` for fonts every device has. */
	readonly google: string | null;
	readonly name: string;
	readonly stack: string;
}

/** A web font with its Google Fonts family, followed by its fallbacks. */
function webFont(name: string, axes: string, fallback: string): EmailFont {
	return { google: `${name.replaceAll(' ', '+')}:${axes}`, name, stack: `'${name}',${fallback}` };
}

const SANS = 'Helvetica,Arial,sans-serif';
const SERIF = 'Georgia,serif';

/** The fonts the editor offers. */
export const EMAIL_FONTS: readonly EmailFont[] = [
	{ google: null, name: 'Arial', stack: 'Arial,Helvetica,sans-serif' },
	{ google: null, name: 'Helvetica', stack: SANS },
	{ google: null, name: 'Georgia', stack: SERIF },
	{ google: null, name: 'Times New Roman', stack: "'Times New Roman',Times,serif" },
	{ google: null, name: 'Courier New', stack: "'Courier New',Courier,monospace" },
	webFont('Archivo', 'ital,wght@0,400;0,600;0,900;1,900', SANS),
	webFont('Cormorant Garamond', 'ital,wght@0,500;0,600;1,500;1,600', SERIF),
	webFont('DM Sans', 'wght@400;500;700', SANS),
	webFont('Fraunces', 'wght@600;800', SERIF),
	webFont('Inter', 'wght@300;400;500;600;700', SANS),
	webFont('Playfair Display', 'ital,wght@0,500;0,700;1,500', SERIF),
	webFont('Space Grotesk', 'wght@400;500;700', SANS),
];

/**
 * The Google Fonts style sheet of the web fonts the styles of a document name,
 * or `null` when they name none.
 *
 * @param document - A template document.
 */
export function webFontsUrl(document: TemplateDocument): string | null {
	const styles: string[] = [];
	const visit = (node: TemplateNode) => {
		for (const attrs of [node.attrs, ...(node.marks?.map(mark => mark.attrs) ?? [])]) {
			if (typeof attrs?.style === 'string') styles.push(attrs.style);
		}
		node.content?.forEach(visit);
	};
	document.content.forEach(visit);
	const used = styles.join(';');
	const families = EMAIL_FONTS.flatMap(font => (font.google !== null && used.includes(font.name) ? [`family=${font.google}`] : []));
	return families.length === 0 ? null : `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}
