/**
 * Thumbnails of the web app's lists: the rendered HTML of a template draft or
 * a component, loaded by a card's `<iframe>`. The HTML may contain anything a
 * user wrote (HTML blocks), so the response is a sandboxed document: no
 * scripts, no forms, no same-origin access, even when opened directly.
 *
 * @module
 */

import { htmlForColorMode } from '@templr/templates/schemas';
import type { ActionErrorCode, ActionResult } from '../actions/result';

/**
 * How long a browser reuses a thumbnail, in seconds: 5 minutes. Cards put the
 * resource's `updatedAt` in the URL, so their own changes show at once; a
 * template only shows changes of its components after this time.
 */
export const THUMBNAIL_MAX_AGE_SECONDS = 5 * 60;

/**
 * The headers of a thumbnail. `sandbox` in the CSP gives the document an
 * opaque origin without scripts, like a sandboxed frame; only images, styles
 * and fonts may load, and only this app may frame it.
 */
export const THUMBNAIL_HEADERS: Readonly<Record<string, string>> = {
	'Cache-Control': `private, max-age=${THUMBNAIL_MAX_AGE_SECONDS}`,
	'Content-Security-Policy': "sandbox; default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline' https:; font-src https: data:; frame-ancestors 'self'",
	'Content-Type': 'text/html; charset=utf-8',
	'Referrer-Policy': 'no-referrer',
	'X-Content-Type-Options': 'nosniff',
};

/** Errors that are the server's fault; every other one hides whether the resource exists. */
const SERVER_ERROR_CODES: ReadonlySet<ActionErrorCode> = new Set(['database_error', 'render_failed', 'storage_error']);

/**
 * The status of a failed thumbnail: `401` without a session, `500` for server
 * errors, and `404` for everything else, so inaccessible resources look missing.
 *
 * @param code - The error code of the operation.
 */
function thumbnailErrorStatus(code: ActionErrorCode): number {
	if (code === 'unauthorized') return 401;
	return SERVER_ERROR_CODES.has(code) ? 500 : 404;
}

/**
 * Turns the result of a template or component preview into the thumbnail
 * response: the HTML with {@link THUMBNAIL_HEADERS}, or an empty error that
 * is never cached.
 *
 * @param result - The preview of `templateOperations` or `componentOperations`.
 *
 * @example
 * ```ts
 * export async function GET(_request: Request, { params }: RouteContext<'/api/workspaces/[workspaceId]/templates/[id]/thumbnail'>) {
 * 	const { id, workspaceId } = await params;
 * 	return thumbnailResponse(await templatesForRequest.preview(workspaceId, id));
 * }
 * ```
 */
export function thumbnailResponse(result: ActionResult<{ readonly html: string }>): Response {
	if (!result.ok) return new Response(null, { headers: { 'Cache-Control': 'no-store' }, status: thumbnailErrorStatus(result.error.code) });
	// The thumbnail is always light: the viewer's dark system must not apply the email's dark styles.
	return new Response(htmlForColorMode(result.data.html, 'light'), { headers: THUMBNAIL_HEADERS, status: 200 });
}
