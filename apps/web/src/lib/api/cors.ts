/**
 * CORS policy of the REST API v1. The API is meant for servers, which send
 * no `Origin` and are not affected by CORS. Browsers are only allowed from the
 * origins listed in `API_CORS_ORIGINS`:
 *
 * | Value | Policy |
 * | --- | --- |
 * | empty (default) | no browser origin is allowed |
 * | `https://a.com,https://b.com` | only those origins |
 * | `*` | any origin |
 *
 * Every v1 request carries the non-safelisted `x-api-key` header, so browsers
 * always send a preflight first: rejecting it blocks the request.
 *
 * @module
 */

import { API_KEY_HEADER } from '@templr/auth/api-keys/request';
import { z } from 'zod';

/** How long browsers may cache a preflight answer, in seconds. */
export const PREFLIGHT_MAX_AGE_SECONDS = 600;

/** The allowed browser origins: `*` for any, or an exact list. */
export type CorsOrigins = '*' | readonly string[];

const originSchema = z.url({ error: 'Each API_CORS_ORIGINS entry must be an origin such as https://app.example.com.', protocol: /^https?$/ }).transform(url => new URL(url).origin);

const corsOriginsSchema = z
	.string()
	.optional()
	.transform(value => value?.trim() ?? '')
	.pipe(
		z.union([
			z.literal('*'),
			z
				.string()
				.transform(value => value.split(',').flatMap(entry => (entry.trim() === '' ? [] : [entry.trim()])))
				.pipe(z.array(originSchema)),
		])
	);

/**
 * Parses `API_CORS_ORIGINS`. Throws on an invalid entry, so a misconfigured
 * instance fails at startup instead of opening or closing the API by mistake.
 *
 * @param value - The variable's value.
 */
export function parseCorsOrigins(value: string | undefined): CorsOrigins {
	const parsed = corsOriginsSchema.safeParse(value);
	if (!parsed.success) throw new Error(`Invalid API_CORS_ORIGINS:\n${z.prettifyError(parsed.error)}`);
	return parsed.data;
}

/**
 * Whether a browser origin may call the API.
 *
 * @param origins - The allowed origins.
 * @param origin - The request's `Origin` header.
 */
export function isOriginAllowed(origins: CorsOrigins, origin: string): boolean {
	return origins === '*' || origins.includes(origin);
}

/**
 * The CORS headers of an actual (non-preflight) response, empty when the
 * request has no `Origin` or the origin is not allowed.
 *
 * @param origins - The allowed origins.
 * @param origin - The request's `Origin` header.
 */
export function corsHeaders(origins: CorsOrigins, origin: string | null): Readonly<Record<string, string>> {
	if (origin === null || !isOriginAllowed(origins, origin)) return { Vary: 'Origin' };
	return { 'Access-Control-Allow-Origin': origins === '*' ? '*' : origin, 'Access-Control-Expose-Headers': 'Retry-After', Vary: 'Origin' };
}

/**
 * The CORS headers of an allowed preflight.
 *
 * @param origins - The allowed origins.
 * @param origin - The request's `Origin` header, already allowed.
 * @param methods - The methods the route accepts.
 */
export function preflightHeaders(origins: CorsOrigins, origin: string, methods: readonly string[]): Readonly<Record<string, string>> {
	return {
		...corsHeaders(origins, origin),
		'Access-Control-Allow-Headers': `content-type, ${API_KEY_HEADER}`,
		'Access-Control-Allow-Methods': [...methods, 'OPTIONS'].join(', '),
		'Access-Control-Max-Age': String(PREFLIGHT_MAX_AGE_SECONDS),
	};
}
