/**
 * Rendering of workspace template documents with `@templr/render`: the social
 * icons are loaded from the bucket when one is configured, and errors are
 * returned as {@link TemplatesError}.
 *
 * @module
 */

import { socialIconsPublicUrl } from '@templr/assets';
import { type RenderedTemplate, type RenderTemplateInput, renderTemplate as renderDocument } from '@templr/render';
import { failure, fromRenderError, success } from '../errors';
import type { TemplatesResult } from '../types';

export type { RenderedTemplate, RenderTemplateInput };

/**
 * Renders a template document to email HTML and plain text. Without a
 * `publicUrl`, the social icons are loaded from the bucket's `S3_PUBLIC_URL`
 * when a bucket is configured (the icons are uploaded to it), else from
 * `BETTER_AUTH_URL`.
 *
 * @example
 * ```ts
 * const result = await renderTemplate({ document, values: { name: 'Jane' } });
 * if (!result.ok) return console.error(result.error.code, result.error.issues);
 * console.log(result.data.html);
 * ```
 *
 * @param input - The document and the values for its variables.
 * @returns The HTML and text, `invalid_document`, `invalid_input` for invalid values, or `render_failed`.
 */
export async function renderTemplate(input: RenderTemplateInput): Promise<TemplatesResult<RenderedTemplate>> {
	const rendered = await renderDocument({ ...input, publicUrl: input.publicUrl ?? socialIconsPublicUrl() ?? undefined });
	return rendered.ok ? success(rendered.data) : failure(fromRenderError(rendered.error));
}
