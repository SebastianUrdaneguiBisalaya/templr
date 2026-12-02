/**
 * Sanitization of HTML blocks with `sanitize-html`, and their variables. The
 * HTML a user pastes is kept as email HTML (tables, inline styles, `<style>`,
 * images, links and Outlook conditional comments), and everything that can
 * run code or load other content is removed: scripts, event handlers,
 * `javascript:` URLs, frames, objects, forms... Server-only: it is applied
 * before a document is saved and again before it is rendered.
 *
 * @module
 */

import sanitizeHtml from 'sanitize-html';
import { HTML_NODE_TYPE, htmlOf, type TemplateDocument, type TemplateNode } from './document';
import type { TemplateValues } from './values';
import { listTemplateVariables, TEMPLATE_VARIABLE_TEXT_PATTERN } from './variables';

/** The attributes allowed on every tag: the presentational ones email HTML relies on. */
const GLOBAL_ATTRIBUTES = ['align', 'bgcolor', 'border', 'cellpadding', 'cellspacing', 'class', 'color', 'dir', 'face', 'height', 'id', 'lang', 'role', 'size', 'style', 'title', 'valign', 'width'];

const OPTIONS: sanitizeHtml.IOptions = {
	allowedAttributes: {
		'*': GLOBAL_ATTRIBUTES,
		a: ['href', 'name', 'rel', 'target'],
		col: ['span'],
		colgroup: ['span'],
		img: ['alt', 'src', 'srcset'],
		td: ['colspan', 'rowspan'],
		th: ['colspan', 'rowspan', 'scope'],
	},
	allowedSchemes: ['http', 'https', 'mailto', 'tel'],
	allowedSchemesByTag: { img: ['http', 'https', 'data'] },
	allowedTags: [...sanitizeHtml.defaults.allowedTags, 'center', 'font', 'img', 'style'],
	// `<style>` is flagged as vulnerable because CSS is kept as written; email HTML needs it, and CSS cannot run scripts in current browsers or email clients.
	allowVulnerableTags: true,
	// Removed with their content: the text of these tags is not email content.
	nonTextTags: ['noscript', 'option', 'script', 'textarea', 'title'],
};

/** An Outlook condition, e.g. `mso`, `gte mso 9` or `!mso`. */
const CONDITION = '[A-Za-z0-9 !&|()]{1,64}';

/** `<!--[if mso]>…<![endif]-->`: a comment for every client but Outlook, which renders its content. The condition is the first group, the content the second. */
const HIDDEN_CONDITIONAL = new RegExp(`<!--\\[if (${CONDITION})\\]>([\\s\\S]*?)<!\\[endif\\]-->`, 'g');

/** `<!--[if !mso]><!-->` and `<!--<![endif]-->`: the markers around content every client renders but Outlook. */
const REVEALED_CONDITIONAL = new RegExp(`<!--\\[if (${CONDITION})\\]><!-->|<!--<!\\[endif\\]-->`, 'g');

/**
 * What the content of a hidden conditional comment may not contain: what
 * would end the comment early in a browser (and expose the rest as HTML), and
 * anything that runs code. Such comments are removed whole.
 */
const UNSAFE_CONDITIONAL_CONTENT = /--!?>|<\s*script|javascript\s*:|\son[a-z]+\s*=/i;

/**
 * Sanitizes the HTML of an HTML block. Outlook conditional comments are kept
 * as written when their condition is plain and their content cannot end the
 * comment early or run code; others are removed like any other comment. They
 * are kept only between tags, never inside an attribute or `<style>`.
 *
 * @example
 * ```ts
 * sanitizeHtmlBlock('<p onclick="x()">Hi</p><script>x()</script>'); // '<p>Hi</p>'
 * ```
 *
 * @param html - The HTML the user pasted.
 * @returns The HTML without scripts or other unsafe content.
 */
export function sanitizeHtmlBlock(html: string): string {
	// Conditional comments are swapped for tokens that sanitize-html keeps as text, then restored.
	const nonce = crypto.randomUUID().replaceAll('-', '');
	const comments: string[] = [];
	const token = (comment: string) => `templr${nonce}c${comments.push(comment) - 1}x`;
	const tokenized = html
		.replace(REVEALED_CONDITIONAL, comment => token(comment))
		.replace(HIDDEN_CONDITIONAL, (comment, _condition: string, content: string) => (UNSAFE_CONDITIONAL_CONTENT.test(content) ? '' : token(comment)));
	if (comments.length === 0) return sanitizeHtml(html, OPTIONS);

	const tokens = new RegExp(`templr${nonce}c(\\d+)x`, 'g');
	// Only text between tags reaches `textFilter`; tokens left in attributes or `<style>` are removed below.
	const sanitized = sanitizeHtml(tokenized, { ...OPTIONS, textFilter: text => text.replace(tokens, (_token, index: string) => comments[Number(index)] ?? '') });
	return sanitized.replace(tokens, '');
}

function sanitizeNode(node: TemplateNode): TemplateNode {
	if (node.type === HTML_NODE_TYPE) return { ...node, attrs: { ...node.attrs, html: sanitizeHtmlBlock(htmlOf(node)) } };
	return node.content === undefined ? node : { ...node, content: node.content.map(sanitizeNode) };
}

/**
 * Sanitizes every HTML block of a document with {@link sanitizeHtmlBlock};
 * every other node is returned unchanged.
 *
 * @param document - A template document.
 * @returns A copy of the document with its HTML blocks sanitized.
 */
export function sanitizeHtmlBlocks(document: TemplateDocument): TemplateDocument {
	return { ...document, content: document.content.map(sanitizeNode) };
}

const ESCAPES: Readonly<Record<string, string>> = { '"': '&quot;', '&': '&amp;', "'": '&#39;', '<': '&lt;', '>': '&gt;' };

/** Escapes text for HTML, in text and in attribute values. */
function escapeHtml(text: string): string {
	return text.replace(/["&'<>]/g, character => ESCAPES[character] ?? character);
}

/**
 * Replaces the variables written as `{{ key }}` in the HTML blocks of a
 * document with their values, escaped as HTML. A variable without a value
 * renders the fallback of the variable nodes with the same key, or nothing.
 * Sanitize the result: a value may still be an unsafe URL.
 *
 * @param document - A template document.
 * @param values - The values for the template variables, by key.
 * @returns A copy of the document with its HTML blocks filled in.
 */
export function fillHtmlBlocks(document: TemplateDocument, values: TemplateValues): TemplateDocument {
	const fallbacks = new Map(listTemplateVariables(document).map(variable => [variable.key, variable.fallback]));
	const fill = (html: string) =>
		html.replace(TEMPLATE_VARIABLE_TEXT_PATTERN, (_written, key: string) => escapeHtml((Object.hasOwn(values, key) ? values[key] : undefined) ?? fallbacks.get(key) ?? ''));
	const fillNode = (node: TemplateNode): TemplateNode => {
		if (node.type === HTML_NODE_TYPE) return { ...node, attrs: { ...node.attrs, html: fill(htmlOf(node)) } };
		return node.content === undefined ? node : { ...node, content: node.content.map(fillNode) };
	};
	return { ...document, content: document.content.map(fillNode) };
}
