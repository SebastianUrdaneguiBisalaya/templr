/**
 * What email clients need in the `<head>` beyond inline styles: columns that
 * stack on narrow screens and the dark mode colors of single blocks.
 *
 * A block sets its own dark colors with the {@link BLOCK_DARK_PROPERTIES}
 * declarations in its inline style (`-tplr-dark-color:#ffffff`). Email clients do
 * not read custom properties reliably, so {@link extractBlockDarkColors} moves
 * them into a class and its `prefers-color-scheme` rules.
 *
 * Pure, so the editor and the server share it.
 *
 * @module
 */

import type { TemplateDocument, TemplateNode } from './document';

/** The inline style declarations that set a block's colors in dark mode. */
export const BLOCK_DARK_PROPERTIES = {
	background: '-tplr-dark-background-color',
	border: '-tplr-dark-border-color',
	text: '-tplr-dark-color',
} as const;

/** The screen width, in CSS pixels, under which columns stack. */
export const COLUMN_STACK_BREAKPOINT = 600;

/** Only hex colors reach the style sheet. */
const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** The classes of the blocks with their own dark colors. */
const CLASS_PREFIX = 'tplr-dk-';

/** The elements whose text takes the dark text color of the block around them. */
const TEXT_DESCENDANTS = ['td', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'span'];

/** The cells of the columns React Email renders. */
const COLUMN = 'td[data-id="__react-email-column"]';

/** The first of four columns, which stack two by two. */
const FIRST_OF_FOUR = `tr>${COLUMN}:first-child:nth-last-child(4)`;

const COLUMN_NODE_TYPES: ReadonlySet<string> = new Set(['twoColumns', 'threeColumns', 'fourColumns']);

/** Stacks columns on narrow screens: one per row, four columns two by two. */
export const COLUMN_STACK_CSS = `@media only screen and (max-width:${COLUMN_STACK_BREAKPOINT}px){${COLUMN}{display:block !important;width:100% !important;box-sizing:border-box}${FIRST_OF_FOUR},${FIRST_OF_FOUR}~td{display:inline-block !important;width:50% !important;vertical-align:top}}`;

/** Whether the document has a columns block. */
export function hasColumns(document: TemplateDocument): boolean {
	const search = (nodes: readonly TemplateNode[]): boolean => nodes.some(node => COLUMN_NODE_TYPES.has(node.type) || search(node.content ?? []));
	return search(document.content);
}

/** The dark colors of an inline style, and the style without them. */
function splitStyle(style: string) {
	const rest: string[] = [];
	const dark: Partial<Record<keyof typeof BLOCK_DARK_PROPERTIES, string>> = {};
	for (const declaration of style.split(';')) {
		const separator = declaration.indexOf(':');
		const property = declaration.slice(0, separator).trim().toLowerCase();
		const value = declaration.slice(separator + 1).trim();
		const name = property === BLOCK_DARK_PROPERTIES.background ? 'background' : property === BLOCK_DARK_PROPERTIES.border ? 'border' : property === BLOCK_DARK_PROPERTIES.text ? 'text' : null;
		if (separator === -1 || name === null) rest.push(declaration);
		else if (HEX_COLOR.test(value)) dark[name] = value;
	}
	return { dark, style: rest.join(';') };
}

/** The rules of one block: its own colors win over those inherited from the blocks around it. */
function blockRules(className: string, colors: Partial<Record<keyof typeof BLOCK_DARK_PROPERTIES, string>>) {
	const own = `.${className}.${className}`;
	const inner = TEXT_DESCENDANTS.map(element => `.${className} ${element}`).join(',');
	const background = colors.background === undefined ? '' : `background-color:${colors.background} !important;`;
	const border = colors.border === undefined ? '' : `border-color:${colors.border} !important;`;
	const text = colors.text === undefined ? '' : `color:${colors.text} !important;-webkit-text-fill-color:${colors.text} !important;`;
	return {
		media: `${own}{${background}${border}${text}}${text === '' ? '' : `${inner}{color:${colors.text} !important}`}`,
		// Outlook.com marks what it darkens with these attributes.
		outlook: `${text === '' ? '' : `[data-ogsc] ${own}{${text}}`}${background === '' ? '' : `[data-ogsb] ${own}{${background}}`}`,
	};
}

/**
 * Moves the dark colors of every block out of its inline style into a class.
 *
 * @param document - A template document.
 * @returns The document to render and the style sheet of its dark colors, `''` when no block has any.
 */
export function extractBlockDarkColors(document: TemplateDocument): { readonly css: string; readonly document: TemplateDocument } {
	const media: string[] = [];
	const outlook: string[] = [];
	const visit = (node: TemplateNode): TemplateNode => {
		const content = node.content?.map(visit);
		const style = node.attrs?.style;
		const next = content === undefined ? node : { ...node, content };
		if (typeof style !== 'string' || !style.includes('-tplr-dark-')) return next;
		const split = splitStyle(style);
		if (Object.keys(split.dark).length === 0) return { ...next, attrs: { ...node.attrs, style: split.style } };
		const className = `${CLASS_PREFIX}${media.length + 1}`;
		const rules = blockRules(className, split.dark);
		media.push(rules.media);
		outlook.push(rules.outlook);
		const classes = typeof node.attrs?.class === 'string' && node.attrs.class !== '' ? `${node.attrs.class} ${className}` : className;
		return { ...next, attrs: { ...node.attrs, class: classes, style: split.style } };
	};
	const content = document.content.map(visit);
	const css = media.length === 0 ? '' : `:root{color-scheme:light dark;supported-color-schemes:light dark}@media (prefers-color-scheme: dark){${media.join('')}}${outlook.join('')}`;
	return { css, document: { ...document, content } };
}
