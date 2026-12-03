/**
 * Paths of the template pages, without a locale prefix (the proxy serves them
 * in the user's locale).
 *
 * @module
 */

/** The template list. */
export const TEMPLATES_PATH = '/templates';

/**
 * The editor of the template `id`.
 *
 * @param id - The template id.
 */
export function templatePath(id: string): string {
	return `${TEMPLATES_PATH}/${encodeURIComponent(id)}`;
}

/**
 * A published version of the template `id`.
 *
 * @param id - The template id.
 * @param version - The version number.
 */
export function versionPath(id: string, version: number): string {
	return `${templatePath(id)}/versions/${version}`;
}

/**
 * The template list with a search text and a page cursor; empty values are left out.
 *
 * @param query - The search text `q` and the page `cursor`.
 */
export function templatesListPath(query: { readonly cursor?: string | undefined; readonly q?: string | undefined }): string {
	const params = new URLSearchParams();
	if (query.q) params.set('q', query.q);
	if (query.cursor) params.set('cursor', query.cursor);
	const search = params.toString();
	return search ? `${TEMPLATES_PATH}?${search}` : TEMPLATES_PATH;
}

/**
 * The thumbnail of the template `id`: its rendered draft, for the cards of the
 * list. `updatedAt` is part of the URL, so a changed template is fetched
 * again instead of served from the browser cache.
 *
 * @param workspaceId - The template's workspace.
 * @param id - The template id.
 * @param updatedAt - When the template last changed.
 */
export function templateThumbnailPath(workspaceId: string, id: string, updatedAt: Date): string {
	return `/api/workspaces/${encodeURIComponent(workspaceId)}/templates/${encodeURIComponent(id)}/thumbnail?v=${updatedAt.getTime()}`;
}
