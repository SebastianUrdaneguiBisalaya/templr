/**
 * The wrapper every REST API v1 route handler goes through: request logging,
 * the API's JSON error format for unexpected failures, security headers and
 * the CORS policy.
 *
 * @example
 * ```ts
 * export const GET = apiRoute('/api/v1/templates', async (request, _context: RouteContext<'/api/v1/templates'>, log) => {
 * 	// ...
 * });
 * export const OPTIONS = preflightRoute('/api/v1/templates', ['GET']);
 * ```
 *
 * @module
 */

import type { Logger } from '@templr/logging';
import { type CorsOrigins, corsHeaders, isOriginAllowed, parseCorsOrigins, preflightHeaders } from './cors';
import { type LoggedHandler, withRequestLog } from './request-log';
import { httpErrorResponse } from './responses';
import { SECURITY_HEADERS, withHeaders } from './security-headers';

/** Read once at startup; an invalid value stops the app. */
const configuredOrigins = parseCorsOrigins(process.env.API_CORS_ORIGINS);

/** Options of {@link apiRoute} and {@link preflightRoute}; tests override them. */
export interface ApiRouteOptions {
	/** The logger; the application logger by default. */
	readonly logger?: Logger;
	/** The allowed browser origins; `API_CORS_ORIGINS` by default. */
	readonly origins?: CorsOrigins;
}

/**
 * Wraps a v1 route handler: logs the request, answers thrown errors with
 * `500 internal_error`, and adds the security and CORS headers.
 *
 * @param route - The route pattern, e.g. `/api/v1/templates/[id]`.
 * @param handler - The route handler.
 * @param options - Overrides for tests.
 */
export function apiRoute<C>(route: string, handler: LoggedHandler<C>, options: ApiRouteOptions = {}): (request: Request, context: C) => Promise<Response> {
	const origins = options.origins ?? configuredOrigins;
	const logged = withRequestLog(route, handler, options.logger);
	return async (request, context) => {
		const response = await logged(request, context);
		return withHeaders(response, { ...SECURITY_HEADERS, ...corsHeaders(origins, request.headers.get('origin')) });
	};
}

/**
 * The `OPTIONS` handler of a v1 route: answers browser preflights from
 * allowed origins with `204` and the CORS headers, and every other origin
 * with `403 cors_forbidden`.
 *
 * @param route - The route pattern.
 * @param methods - The methods the route accepts, e.g. `['GET']`.
 * @param options - Overrides for tests.
 */
export function preflightRoute(route: string, methods: readonly string[], options: ApiRouteOptions = {}): (request: Request, context: object) => Promise<Response> {
	const origins = options.origins ?? configuredOrigins;
	return apiRoute(
		route,
		request => {
			const origin = request.headers.get('origin');
			if (origin === null) return Promise.resolve(new Response(null, { status: 204 }));
			if (!isOriginAllowed(origins, origin)) return Promise.resolve(httpErrorResponse('cors_forbidden', 'This origin is not allowed to call the API.'));
			return Promise.resolve(withHeaders(new Response(null, { status: 204 }), preflightHeaders(origins, origin, methods)));
		},
		{ ...options, origins }
	);
}
