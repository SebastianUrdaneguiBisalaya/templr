/**
 * Security headers set on every REST API v1 response. The API only returns
 * JSON, so nothing may be sniffed, framed, cached or loaded as a document.
 *
 * @module
 */

/** The headers and their values. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
	'Cache-Control': 'no-store',
	'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
	'Referrer-Policy': 'no-referrer',
	'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
};

/**
 * Returns `response` with `headers` added, replacing existing values. Builds a
 * new response because some responses have immutable headers.
 *
 * @param response - The handler's response.
 * @param headers - The headers to set.
 */
export function withHeaders(response: Response, headers: Readonly<Record<string, string>>): Response {
	const merged = new Headers(response.headers);
	for (const [name, value] of Object.entries(headers)) merged.set(name, value);
	return new Response(response.body, { headers: merged, status: response.status, statusText: response.statusText });
}
