/**
 * Sanitization of HTML blocks with `sanitize-html`. The HTML a user pastes is
 * kept as email HTML (tables, inline styles, `<style>`, images and links), and
 * everything that can run code or load other content is removed: scripts,
 * event handlers, `javascript:` URLs, frames, objects, forms... Server-only:
 * it is applied before a document is saved and again before it is rendered.
 *
 * @module
 */

import sanitizeHtml from 'sanitize-html';
import { HTML_NODE_TYPE, htmlOf, type TemplateDocument, type TemplateNode } from './document';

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

/**
 * Sanitizes the HTML of an HTML block.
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
	return sanitizeHtml(html, OPTIONS);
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
