/**
 * Server-side rendering of template documents to email HTML and plain text,
 * without a browser: a headless TipTap editor holds the document and
 * `composeReactEmail` renders it through React Email.
 *
 * @module
 */

import { composeReactEmail } from '@react-email/editor/core';
import { Editor, getSchema } from '@tiptap/core';
import { z } from 'zod';
import { failure, fromZodError, RenderError, success } from '../errors';
import type { RenderResult } from '../types';
import { applyBrand, BRAND_VARIABLE_PREFIX, type TemplateBrandInput, templateBrandSchema } from './brand';
import { addDarkMode, parseDarkColors } from './dark-mode';
import { type TemplateDocument, templateDocumentSchema } from './document';
import { createTemplateExtensions } from './extensions';
import { webFontsUrl } from './fonts';
import { fillHtmlBlocks, sanitizeHtmlBlocks } from './html';
import { COLUMN_STACK_CSS, extractBlockDarkColors, hasColumns } from './responsive';
import { omitUnsetBrandLinks } from './sections';
import { parseTemplateValues, type templateValuesSchema } from './values';

/** Input of {@link renderTemplate}. */
export interface RenderTemplateInput {
	/** The brand kit the template follows: its tokens replace the token references, its variables fill the brand variables and its social links the social blocks set to them. Without one, references take their fallbacks. */
	readonly brand?: TemplateBrandInput;
	/** The template document, usually read from the database. Validated before rendering. */
	readonly document: z.input<typeof templateDocumentSchema>;
	/** The public URL the social icons are loaded from, e.g. the bucket they are uploaded to. Defaults to `BETTER_AUTH_URL`; without it, icon paths are relative. */
	readonly publicUrl?: string;
	/** Values for the template placeholders, by key. Validated before rendering; missing keys use the placeholder's fallback. */
	readonly values?: z.input<typeof templateValuesSchema>;
}

/** A template rendered for email clients. */
export interface RenderedTemplate {
	/** The email HTML, unformatted. */
	readonly html: string;
	/** The plain-text version of the email. */
	readonly text: string;
}

/**
 * Renders a template document to email HTML and plain text. The variables of
 * HTML blocks are filled in and the blocks sanitized first; the brand's
 * tokens and variables are applied before that, and links to a brand variable
 * left unfilled are left out; the dark mode colors, when
 * set, add their rules to the HTML.
 *
 * @example
 * ```ts
 * const result = await renderTemplate({ document, values: { name: 'Jane' } });
 * if (!result.ok) return console.error(result.error.code, result.error.issues);
 * console.log(result.data.html);
 * ```
 *
 * @param input - The document and the values for its variables.
 * @returns The HTML and text, `invalid_document`, `invalid_input` for invalid values or brand, or `render_failed`.
 */
export async function renderTemplate(input: RenderTemplateInput): Promise<RenderResult<RenderedTemplate>> {
	const parsed = templateDocumentSchema.safeParse(input.document);
	if (!parsed.success) {
		return failure(fromZodError('invalid_document', 'The template document is invalid.', parsed.error));
	}

	const brand = templateBrandSchema.safeParse(input.brand ?? {});
	if (!brand.success) return failure(fromZodError('invalid_input', 'The brand is invalid.', brand.error));

	const given = parseTemplateValues(input.values);
	if (!given.ok) return given;
	// The brand variables (legal links) are defaults: values given for them win.
	const values = { ...brand.data.variables, ...given.data };

	// Links to a brand variable that neither the brand nor the values fill are left out.
	const branded = omitUnsetBrandLinks(applyBrand(parsed.data, { ...brand.data, variables: Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith(BRAND_VARIABLE_PREFIX))) }));
	const darkColors = parseDarkColors(branded);
	if (!darkColors.success) return failure(fromZodError('invalid_document', 'The dark mode colors of the template are invalid.', darkColors.error));

	const extensions = createTemplateExtensions(values, { brand: brand.data, publicUrl: resolvePublicUrl(input.publicUrl) });
	const checked = checkDocument(branded, extensions);
	if (!checked.ok) return checked;

	// Values are filled in before sanitizing, so an unsafe URL in a value is removed too.
	const filled = sanitizeHtmlBlocks(fillHtmlBlocks(branded, values));
	const { css: blockDarkCss, document } = extractBlockDarkColors(filled);
	let editor: Editor | null = null;
	try {
		editor = new Editor({ content: document, element: null, extensions });
		const rendered = await composeReactEmail({ editor, pretty: false });
		const html = addHeadTags(rendered.unformattedHtml, headTags(webFontsUrl(document), hasColumns(document) ? COLUMN_STACK_CSS : '', blockDarkCss));
		return success({ html: addDarkMode(html, darkColors.data), text: rendered.text });
	} catch (error) {
		if (error instanceof z.ZodError) {
			return failure(fromZodError('invalid_document', 'The template document has invalid attributes.', error));
		}
		return failure(new RenderError('render_failed', 'The template could not be rendered.', { cause: error instanceof Error ? error : undefined }));
	} finally {
		editor?.destroy();
	}
}

/** The `<head>` tags of the web fonts, the column stacking and the dark colors of single blocks. */
function headTags(fonts: string | null, columnsCss: string, darkCss: string): string {
	const link = fonts === null ? '' : `<link rel="stylesheet" href="${fonts.replaceAll('&', '&amp;')}"/>`;
	const meta = darkCss === '' ? '' : '<meta name="color-scheme" content="light dark"/><meta name="supported-color-schemes" content="light dark"/>';
	const css = `${columnsCss}${darkCss}`;
	return `${link}${meta}${css === '' ? '' : `<style>${css}</style>`}`;
}

/** Adds tags at the end of the `<head>`. */
function addHeadTags(html: string, tags: string): string {
	return tags === '' ? html : html.replace(/<\/head\s*>/i, match => `${tags}${match}`);
}

/** The public URL of the social icons without a trailing slash: the given one, else `BETTER_AUTH_URL`, else empty. */
function resolvePublicUrl(publicUrl: string | undefined): string {
	const url = z.url().safeParse(publicUrl ?? process.env.BETTER_AUTH_URL);
	return url.success ? url.data.replace(/\/+$/, '') : '';
}

/**
 * Checks the document against the editor schema: every node and mark type must
 * exist and every node must have valid children. Without this check, TipTap
 * falls back to parsing the content as HTML, which needs a DOM on the server.
 */
function checkDocument(document: TemplateDocument, extensions: Parameters<typeof getSchema>[0]): RenderResult<null> {
	try {
		getSchema(extensions).nodeFromJSON(document).check();
		return success(null);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return failure(new RenderError('invalid_document', 'The template document does not match the editor schema.', { cause: error instanceof Error ? error : undefined, issues: [message] }));
	}
}
