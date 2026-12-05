/**
 * Where the app opens the editor of a template. Pure: safe to import anywhere.
 *
 * @module
 */

/**
 * The link that opens the editor of a template, without a locale prefix (the
 * app serves it in the user's locale). The editor shows the template of the
 * user's active workspace.
 *
 * @param baseUrl - The public base URL of the app (`BETTER_AUTH_URL`).
 * @param templateId - The template id.
 *
 * @example
 * ```ts
 * templateEditorUrl('https://app.templr.dev', id); // 'https://app.templr.dev/templates/<id>'
 * ```
 */
export function templateEditorUrl(baseUrl: string, templateId: string): string {
	return new URL(`/templates/${encodeURIComponent(templateId)}`, baseUrl).toString();
}
