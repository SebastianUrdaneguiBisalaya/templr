/**
 * Conversion of an existing HTML email into a template document of editable
 * blocks (TipTap JSON). Best effort, not a pixel-perfect copy:
 *
 * 1. The CSS of `<style>` is inlined with `juice`, so styles that blocks can
 *    hold are kept.
 * 2. The HTML is sanitized with `sanitize-html`: scripts and other unsafe
 *    content are removed.
 * 3. The HTML is parsed with `htmlparser2` and each element is mapped to the
 *    matching block (paragraph, heading, list, image, button, table...).
 *    Content without a matching block is kept in an HTML block, not dropped.
 * 4. `{{ key }}` text with a valid key becomes a variable.
 *
 * What cannot be kept (media queries, dark mode rules, Outlook conditional
 * comments) is counted in a report, so the user knows what was simplified.
 *
 * @module
 */

import { type DarkColors, GLOBAL_CONTENT_NODE_TYPE } from '@templr/render/dark-mode';
import { HTML_NODE_TYPE, htmlBlockBytes, MAX_HTML_BLOCK_BYTES, type TemplateDocument, type TemplateNode } from '@templr/render/document';
import { TEMPLATE_VARIABLE_TEXT_PATTERN } from '@templr/render/variables';
import type { ChildNode, Element } from 'domhandler';
import { getOuterHTML, textContent } from 'domutils';
import { parseDocument } from 'htmlparser2';
import juice from 'juice';
import sanitizeHtml from 'sanitize-html';
import { failure, success, TemplatesError } from '../errors';
import type { TemplatesResult } from '../types';
import { MAX_IMPORT_HTML_BYTES } from './limits';

/** What the import simplified or kept as HTML, to tell the user. */
export interface HtmlImportReport {
	/** Dark mode media queries (`prefers-color-scheme`) where no color could be read, so they were removed. */
	readonly darkModeRules: number;
	/** Content without a matching block that did not fit in an HTML block, removed. */
	readonly dropped: number;
	/** Content without a matching block, kept in HTML blocks. */
	readonly htmlBlocks: number;
	/** Other media queries (e.g. for mobile screens) removed. */
	readonly mediaQueries: number;
	/** Outlook conditional comments (`[if mso]`) removed. */
	readonly outlookComments: number;
}

/** The result of {@link convertHtmlEmail}. */
export interface ConvertedHtmlEmail {
	readonly document: TemplateDocument;
	readonly report: HtmlImportReport;
}

/** Tags allowed by the sanitizer: email content, without `<style>` (already inlined). */
const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
	allowedAttributes: {
		'*': ['align', 'bgcolor', 'border', 'cellpadding', 'cellspacing', 'color', 'dir', 'height', 'lang', 'style', 'valign', 'width'],
		a: ['href', 'target'],
		img: ['alt', 'src'],
		td: ['colspan', 'rowspan'],
		th: ['colspan', 'rowspan', 'scope'],
	},
	allowedSchemes: ['http', 'https', 'mailto', 'tel'],
	allowedSchemesByTag: { img: ['http', 'https', 'data'] },
	allowedTags: [...sanitizeHtml.defaults.allowedTags.filter(tag => tag !== 'style'), 'center', 'font', 'img'],
	// Removed with their content: the text of these tags is not email content.
	nonTextTags: ['head', 'noscript', 'option', 'script', 'style', 'textarea', 'title'],
};

/** `<!--[if …]>` openers of Outlook conditional comments. */
const OUTLOOK_COMMENT = /<!--\[if [^\]]*\]>/gi;
/** The `<style>` elements of the HTML, with their CSS as the first group. */
const STYLE_ELEMENT = /<style[^>]*>([\s\S]*?)<\/style>/gi;
/** A media query and whether it is a dark mode one. */
const MEDIA_QUERY = /@media[^{]*\{/gi;
const DARK_MODE = /prefers-color-scheme\s*:\s*dark/i;

/** Elements that hold text and inline elements. */
const TEXT_TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
/** Elements converted to a generic block container (`div`). */
const CONTAINER_TAGS = new Set(['article', 'aside', 'body', 'center', 'div', 'figure', 'footer', 'header', 'html', 'main', 'nav', 'section']);
/** Inline elements and the mark each one applies, if any. */
const INLINE_MARKS: Readonly<Record<string, string | null>> = {
	abbr: null,
	b: 'bold',
	cite: null,
	code: 'code',
	del: 'strike',
	em: 'italic',
	font: null,
	i: 'italic',
	kbd: null,
	mark: null,
	q: null,
	s: 'strike',
	small: null,
	span: null,
	strike: 'strike',
	strong: 'bold',
	sub: null,
	sup: 'sup',
	time: null,
	u: 'underline',
};
/** Elements that are block-level even inside text: they end the current paragraph. */
const BLOCK_TAGS = new Set([
	...TEXT_TAGS,
	...CONTAINER_TAGS,
	'blockquote',
	'caption',
	'dd',
	'dl',
	'dt',
	'figcaption',
	'hr',
	'img',
	'li',
	'ol',
	'pre',
	'table',
	'tbody',
	'td',
	'tfoot',
	'th',
	'thead',
	'tr',
	'ul',
]);

type Mark = NonNullable<TemplateNode['marks']>[number];

/** Counts what the conversion did, as it goes. */
interface Counters {
	dropped: number;
	htmlBlocks: number;
}

const paragraph = (content: TemplateNode[] = [], style?: string): TemplateNode => ({
	...(style ? { attrs: { style } } : {}),
	...(content.length > 0 ? { content } : {}),
	type: 'paragraph',
});

const isElement = (node: ChildNode): node is Element => node.type === 'tag';
const isText = (node: ChildNode): node is ChildNode & { data: string } => node.type === 'text';

/** The inline style of an element, with its `align` and `bgcolor` attributes as CSS. */
function styleOf(element: Element, extra = ''): string | undefined {
	const parts = [element.attribs.style?.trim().replace(/;$/, ''), extra];
	if (element.attribs.bgcolor) parts.push(`background-color:${element.attribs.bgcolor}`);
	if (element.attribs.color) parts.push(`color:${element.attribs.color}`);
	const style = parts.filter(part => part !== undefined && part !== '').join(';');
	return style === '' ? undefined : style;
}

/** The attributes of an element that exist on a node, with its style. */
function attributesOf(element: Element, names: readonly string[], extra = ''): Record<string, string> {
	const style = styleOf(element, extra);
	const attributes: Record<string, string> = style ? { style } : {};
	for (const name of names) {
		const value = element.attribs[name];
		if (value !== undefined) attributes[name] = value;
	}
	return attributes;
}

/** Keeps an element without a matching block as an HTML block, or drops it when it is too large for one. */
function htmlBlock(element: Element, counters: Counters): TemplateNode[] {
	const html = getOuterHTML(element);
	if (htmlBlockBytes(html) > MAX_HTML_BLOCK_BYTES) {
		counters.dropped += 1;
		return [];
	}
	counters.htmlBlocks += 1;
	return [{ attrs: { html }, type: HTML_NODE_TYPE }];
}

/** Splits text into text and variable nodes: `{{ key }}` with a valid key becomes a variable. */
function textNodes(text: string, marks: readonly Mark[]): TemplateNode[] {
	const nodes: TemplateNode[] = [];
	const withMarks = (node: TemplateNode): TemplateNode => (marks.length > 0 ? { ...node, marks: [...marks] } : node);
	let last = 0;
	for (const match of text.matchAll(TEMPLATE_VARIABLE_TEXT_PATTERN)) {
		const before = text.slice(last, match.index);
		if (before !== '') nodes.push(withMarks({ text: before, type: 'text' }));
		nodes.push(withMarks({ attrs: { fallback: null, key: match[1] ?? '' }, type: 'variable' }));
		last = match.index + match[0].length;
	}
	const rest = text.slice(last);
	if (rest !== '') nodes.push(withMarks({ text: rest, type: 'text' }));
	return nodes;
}

/** Converts inline content: text with its marks (bold, links...), variables and line breaks. */
function inlineNodes(children: readonly ChildNode[], marks: readonly Mark[]): TemplateNode[] {
	return children.flatMap((child): TemplateNode[] => {
		if (isText(child)) return textNodes(child.data.replace(/\s+/g, ' '), marks);
		if (!isElement(child)) return [];
		const tag = child.name;
		if (tag === 'br') return [{ type: 'hardBreak' }];
		const next = [...marks];
		if (tag === 'a' && child.attribs.href) next.push({ attrs: { href: child.attribs.href, target: child.attribs.target ?? '_blank' }, type: 'link' });
		const mark = INLINE_MARKS[tag];
		if (mark) next.push({ type: mark });
		const style = styleOf(child);
		if ((tag === 'span' || tag === 'font') && style) next.push({ attrs: { style }, type: 'preservedStyle' });
		return inlineNodes(child.children, next);
	});
}

/** Trims the spaces at both ends of a paragraph's text, and drops it when nothing is left. */
function trimInline(nodes: TemplateNode[]): TemplateNode[] {
	const trimmed = [...nodes];
	const first = trimmed[0];
	if (first?.type === 'text' && first.text !== undefined) trimmed[0] = { ...first, text: first.text.trimStart() };
	const lastIndex = trimmed.length - 1;
	const last = trimmed[lastIndex];
	if (last?.type === 'text' && last.text !== undefined) trimmed[lastIndex] = { ...last, text: last.text.trimEnd() };
	return trimmed.filter(node => node.type !== 'text' || (node.text !== undefined && node.text !== ''));
}

/** Whether an element (or any of its descendants) is block-level, so it cannot be converted as text. */
function hasBlockContent(element: Element): boolean {
	return element.children.some(child => isElement(child) && (BLOCK_TAGS.has(child.name) || hasBlockContent(child)));
}

/** Whether a link looks like a button: a link with a background or padding. */
function isButtonLink(element: Element): boolean {
	const style = element.attribs.style ?? '';
	return /background(-color)?\s*:/i.test(style) || (/display\s*:\s*inline-block/i.test(style) && /padding/i.test(style));
}

/** Converts an image, linked when it is inside a link. */
function imageNode(element: Element, href?: string): TemplateNode[] {
	const src = element.attribs.src;
	if (!src) return [];
	const attributes: Record<string, string> = { src, ...attributesOf(element, ['alt', 'width', 'height']) };
	if (href) attributes.href = href;
	return [{ attrs: attributes, type: 'image' }];
}

/** Converts a table to a table node with its rows and cells, or nothing when it has no cells. */
function tableNode(element: Element, counters: Counters): TemplateNode[] {
	const rows = element.children.filter(isElement).flatMap(child => (child.name === 'tr' ? [child] : ['thead', 'tbody', 'tfoot'].includes(child.name) ? child.children.filter(isElement) : []));
	const rowNodes = rows
		.filter(row => row.name === 'tr')
		.map((row): TemplateNode | null => {
			const cells = row.children.filter(isElement).filter(cell => cell.name === 'td' || cell.name === 'th');
			if (cells.length === 0) return null;
			return {
				attrs: attributesOf(row, ['valign', 'align', 'height']),
				content: cells.map(cell => {
					const content = blockNodes(cell.children, counters);
					return {
						attrs: attributesOf(cell, ['valign', 'colspan', 'rowspan', 'align', 'width', 'height']),
						content: content.length > 0 ? content : [paragraph()],
						type: cell.name === 'th' ? 'tableHeader' : 'tableCell',
					};
				}),
				type: 'tableRow',
			};
		})
		.filter(row => row !== null);
	if (rowNodes.length === 0) return [];
	return [{ attrs: attributesOf(element, ['border', 'cellpadding', 'cellspacing', 'align', 'width', 'height']), content: rowNodes, type: 'table' }];
}

/** Converts a list to a list node with its items. */
function listNode(element: Element, counters: Counters): TemplateNode[] {
	const items = element.children
		.filter(isElement)
		.filter(child => child.name === 'li')
		.map((item): TemplateNode => {
			const content = blockNodes(item.children, counters);
			// A list item starts with a paragraph.
			if (content[0]?.type !== 'paragraph') content.unshift(paragraph());
			return { content, type: 'listItem' };
		});
	if (items.length === 0) return [];
	return [{ ...(element.attribs.style ? { attrs: { style: element.attribs.style } } : {}), content: items, type: element.name === 'ol' ? 'orderedList' : 'bulletList' }];
}

/** Converts one block-level element to its blocks. */
function blockElement(element: Element, counters: Counters): TemplateNode[] {
	const tag = element.name;
	if (TEXT_TAGS.has(tag)) {
		// Text with images or tables inside is converted as a container.
		if (hasBlockContent(element)) return blockNodes(element.children, counters);
		const content = trimInline(inlineNodes(element.children, []));
		const style = styleOf(element, element.attribs.align ? `text-align:${element.attribs.align}` : '');
		if (tag === 'p') return [paragraph(content, style)];
		return [{ attrs: { level: Number(tag.slice(1)), ...(style ? { style } : {}) }, ...(content.length > 0 ? { content } : {}), type: 'heading' }];
	}
	if (CONTAINER_TAGS.has(tag)) {
		const content = blockNodes(element.children, counters);
		if (content.length === 0) return [];
		// The document and its body only wrap the content.
		if (tag === 'html' || tag === 'body') return content;
		return [{ attrs: attributesOf(element, ['align', 'width', 'height'], tag === 'center' ? 'text-align:center' : ''), content, type: 'div' }];
	}
	switch (tag) {
		case 'table':
			return tableNode(element, counters);
		case 'thead':
		case 'tbody':
		case 'tfoot':
		case 'tr':
		case 'td':
		case 'th':
			// Table parts outside a table: their content.
			return blockNodes(element.children, counters);
		case 'ul':
		case 'ol':
			return listNode(element, counters);
		case 'li':
			return blockNodes(element.children, counters);
		case 'blockquote': {
			const content = blockNodes(element.children, counters);
			return [{ content: content.length > 0 ? content : [paragraph()], type: 'blockquote' }];
		}
		case 'pre': {
			const text = textContent(element);
			return [{ ...(text !== '' ? { content: [{ text, type: 'text' }] } : {}), type: 'codeBlock' }];
		}
		case 'hr':
			return [{ type: 'horizontalRule' }];
		case 'img':
			return imageNode(element);
		default:
			return htmlBlock(element, counters);
	}
}

/**
 * Converts the children of a block container: block-level elements become
 * blocks, and the inline content between them becomes paragraphs.
 */
function blockNodes(children: readonly ChildNode[], counters: Counters): TemplateNode[] {
	const blocks: TemplateNode[] = [];
	let inline: ChildNode[] = [];
	const flush = () => {
		const content = trimInline(inlineNodes(inline, []));
		if (content.some(node => node.type !== 'hardBreak')) blocks.push(paragraph(content));
		inline = [];
	};
	for (const child of children) {
		if (isElement(child) && child.name === 'a') {
			const images = child.children.filter(isElement).filter(inner => inner.name === 'img');
			// A link around an image: a linked image.
			if (images.length === 1 && textContent(child).trim() === '' && images[0]) {
				flush();
				blocks.push(...imageNode(images[0], child.attribs.href));
				continue;
			}
			// A link styled as a button, on its own.
			if (isButtonLink(child) && !hasBlockContent(child)) {
				flush();
				// A button holds plain text: the editor schema rejects marks (bold, styled spans...) inside it.
				const content = trimInline(inlineNodes(child.children, [])).map(({ marks: _marks, ...node }) => node);
				blocks.push({
					attrs: {
						...(alignmentAround(child) ? { alignment: alignmentAround(child) } : {}),
						...(child.attribs.href ? { href: child.attribs.href } : {}),
						...(child.attribs.style ? { style: child.attribs.style } : {}),
					},
					...(content.length > 0 ? { content } : {}),
					type: 'button',
				});
				continue;
			}
		}
		if (isElement(child)) {
			const inlineTag = child.name in INLINE_MARKS || child.name === 'a' || child.name === 'br';
			// Block-level elements, unknown ones (kept as HTML) and inline ones wrapping blocks end the paragraph.
			if (!inlineTag || hasBlockContent(child)) {
				flush();
				blocks.push(...(inlineTag ? blockNodes(child.children, counters) : blockElement(child, counters)));
				continue;
			}
		}
		inline.push(child);
	}
	flush();
	return blocks;
}

/** A hex color as `#rrggbb` in lower case, or `undefined` when it is not a hex color (`rgb()`, names...). */
function hexColor(value: string): string | undefined {
	const color = value
		.replace(/!important/i, '')
		.trim()
		.toLowerCase();
	if (/^#[0-9a-f]{6}$/.test(color)) return color;
	const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(color);
	return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : undefined;
}

/** The value of a CSS property in a list of declarations (`a:b;c:d`), or `undefined`. */
function declaredValue(declarations: string, property: string): string | undefined {
	for (const declaration of declarations.split(';')) {
		const colon = declaration.indexOf(':');
		if (colon !== -1 && declaration.slice(0, colon).trim().toLowerCase() === property) return declaration.slice(colon + 1).trim();
	}
	return undefined;
}

/** The body of the block that opens at `open` (the index of its `{`), without the braces. */
function blockBody(css: string, open: number): string {
	let depth = 0;
	for (let index = open; index < css.length; index += 1) {
		if (css[index] === '{') depth += 1;
		else if (css[index] === '}' && --depth === 0) return css.slice(open + 1, index);
	}
	return css.slice(open + 1);
}

/** The dark colors a dark mode media query sets, read from the rules of Templr's own export (`body`, `a`, `a.button`). */
function darkColorsOf(body: string): DarkColors {
	const colors: { -readonly [Name in keyof DarkColors]: DarkColors[Name] } = {};
	for (const [, selectorList = '', declarations = ''] of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		const selectors = selectorList.split(',').map(selector => selector.trim());
		// `[data-ogsc] …` rules repeat the same colors for Outlook.com.
		if (selectors.some(selector => selector.startsWith('['))) continue;
		const text = hexColor(declaredValue(declarations, 'color') ?? '');
		const background = hexColor(declaredValue(declarations, 'background-color') ?? declaredValue(declarations, 'background') ?? '');
		if (selectors.includes('a.button span') && text) colors.buttonText = text;
		else if (selectors.includes('a.button') && background) colors.buttonBackground = background;
		else if (selectors.includes('a') && text) colors.link = text;
		else if (selectors.includes('body')) {
			if (background) colors.background = background;
			if (text) colors.text = text;
		}
	}
	return colors;
}

/** The dark colors of the dark mode media queries of the HTML, and how many of those queries set none. */
function readDarkColors(html: string): { readonly colors: DarkColors; readonly unread: number } {
	let colors: DarkColors = {};
	let unread = 0;
	for (const [, css = ''] of html.matchAll(STYLE_ELEMENT)) {
		for (const match of css.matchAll(MEDIA_QUERY)) {
			if (!DARK_MODE.test(match[0])) continue;
			const read = darkColorsOf(blockBody(css, match.index + match[0].length - 1));
			if (Object.keys(read).length === 0) unread += 1;
			colors = { ...colors, ...read };
		}
	}
	return { colors, unread };
}

/** Every element below the given nodes, in document order. */
function elementsOf(nodes: readonly ChildNode[]): Element[] {
	return nodes.filter(isElement).flatMap(element => [element, ...elementsOf(element.children)]);
}

/** The color most text links share, as hex, or `undefined` when there is none. Buttons are links too and are left out. */
function dominantLinkColor(nodes: readonly ChildNode[]): string | undefined {
	const counts = new Map<string, number>();
	for (const element of elementsOf(nodes)) {
		if (element.name !== 'a' || !element.attribs.href || isButtonLink(element)) continue;
		const color = hexColor(declaredValue(element.attribs.style ?? '', 'color') ?? '');
		if (color) counts.set(color, (counts.get(color) ?? 0) + 1);
	}
	return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** Where the cell or block around an element aligns its content (`align` or `text-align`), or `undefined`. */
function alignmentAround(element: Element): 'center' | 'left' | 'right' | undefined {
	for (let parent = element.parent; parent; parent = parent.parent) {
		if (!isElement(parent)) continue;
		const value = (parent.attribs.align ?? declaredValue(parent.attribs.style ?? '', 'text-align') ?? '').trim().toLowerCase();
		if (value === 'left' || value === 'center' || value === 'right') return value;
	}
	return undefined;
}

/** The global content node that holds the link color and the dark colors, or nothing when there are none. */
function globalContentNodes(linkColor: string | undefined, darkColors: DarkColors): TemplateNode[] {
	const darkSet = Object.keys(darkColors).length > 0;
	if (!linkColor && !darkSet) return [];
	const styles = linkColor ? [{ classReference: 'link', id: 'link', inputs: [{ classReference: 'link', label: 'Color', prop: 'color', type: 'color', value: linkColor }], title: 'Link' }] : [];
	return [{ attrs: { data: { ...(darkSet ? { darkColors } : {}), ...(styles.length > 0 ? { styles } : {}) } }, type: GLOBAL_CONTENT_NODE_TYPE }];
}

/** Counts the CSS and comments that cannot be kept: media queries and Outlook conditional comments. Dark mode rules are read by {@link readDarkColors}. */
function countUnkept(html: string): Pick<HtmlImportReport, 'mediaQueries' | 'outlookComments'> {
	let mediaQueries = 0;
	for (const [, css = ''] of html.matchAll(STYLE_ELEMENT)) {
		for (const [query] of css.matchAll(MEDIA_QUERY)) {
			if (!DARK_MODE.test(query)) mediaQueries += 1;
		}
	}
	return { mediaQueries, outlookComments: [...html.matchAll(OUTLOOK_COMMENT)].length };
}

/**
 * Converts an HTML email into a template document of editable blocks, with a
 * report of what was simplified. See the module documentation for the steps.
 *
 * @example
 * ```ts
 * const converted = convertHtmlEmail('<p>Hi {{ name }}</p>');
 * if (converted.ok) await createTemplate(userId, workspaceId, { document: converted.data.document, name: 'Imported' });
 * ```
 *
 * @param html - The HTML email, at most {@link MAX_IMPORT_HTML_BYTES} bytes.
 * @returns The document and the report, or `invalid_input` when the HTML is too large or cannot be read.
 */
export function convertHtmlEmail(html: string): TemplatesResult<ConvertedHtmlEmail> {
	if (new TextEncoder().encode(html).byteLength > MAX_IMPORT_HTML_BYTES) {
		return failure(new TemplatesError('invalid_input', `The HTML is larger than ${MAX_IMPORT_HTML_BYTES / 1024} KB.`));
	}
	const unkept = countUnkept(html);
	let inlined: string;
	try {
		// Media queries and fonts cannot be inlined; they are counted above and dropped.
		inlined = juice(html, { preserveFontFaces: false, preserveImportant: true, preserveMediaQueries: false, removeStyleTags: true });
	} catch (error) {
		return failure(new TemplatesError('invalid_input', 'The HTML could not be read.', { cause: error instanceof Error ? error : undefined }));
	}
	const counters: Counters = { dropped: 0, htmlBlocks: 0 };
	const children = parseDocument(sanitizeHtml(inlined, SANITIZE_OPTIONS)).children;
	const content = blockNodes(children, counters);
	const dark = readDarkColors(html);
	return success({
		document: { content: [...globalContentNodes(dominantLinkColor(children), dark.colors), ...(content.length > 0 ? content : [paragraph()])], type: 'doc' },
		report: { ...unkept, darkModeRules: dark.unread, dropped: counters.dropped, htmlBlocks: counters.htmlBlocks },
	});
}
