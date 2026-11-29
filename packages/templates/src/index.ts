/**
 * `@templr/templates`: the email templates domain of Templr. Template
 * documents are the TipTap JSON produced by `@react-email/editor`, rendered to
 * email HTML and plain text on the server, without a browser. Every error is
 * returned as a {@link TemplatesResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { renderTemplate } from '@templr/templates';
 *
 * const result = await renderTemplate({ document, values: { name: 'Jane' } });
 * if (!result.ok) return console.error(result.error.code, result.error.issues);
 * console.log(result.data.html, result.data.text);
 * ```
 *
 * @packageDocumentation
 */

export { TemplatesError, type TemplatesErrorCode, type TemplatesErrorOptions } from './errors';
export { type TemplateDocument, type TemplateNode, templateDocumentSchema, templateMarkSchema, templateNodeSchema } from './render/document';
export { createTemplateExtensions, createVariableNode, ImageNode, type TemplateValues } from './render/extensions';
export { type RenderedTemplate, type RenderTemplateInput, renderTemplate } from './render/render';
export type { TemplatesFailure, TemplatesResult, TemplatesSuccess } from './types';
