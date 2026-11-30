/**
 * One log entry per REST API v1 request: method, route, status, duration and
 * the API key's workspace.
 *
 * @module
 */

import { type Logger, logger } from '@templr/logging';
import { httpErrorResponse } from './responses';

/** Request details a handler adds to its log entry once it knows them. */
export interface RequestLog {
	/** The workspace of the API key, set after the key is verified. */
	workspaceId?: string;
}

/** A route handler that can add details to its log entry. */
export type LoggedHandler<C> = (request: Request, context: C, log: RequestLog) => Promise<Response>;

const apiLogger = logger.child({ module: 'api' });

/**
 * Wraps a route handler so every request is logged once when it ends. 5xx
 * responses and thrown errors log at `error`, 4xx at `warn`, the rest at
 * `info`. A thrown error is logged with its stack and answered with a JSON
 * `500 internal_error`, so clients always get the API's error format.
 *
 * @param route - The route pattern, e.g. `/api/v1/templates/[id]`.
 * @param handler - The route handler.
 * @param log - The logger; the application logger by default.
 */
export function withRequestLog<C>(route: string, handler: LoggedHandler<C>, log: Logger = apiLogger): (request: Request, context: C) => Promise<Response> {
	return async (request, context) => {
		const startedAt = performance.now();
		const details: RequestLog = {};
		const entry = (status: number) => ({ durationMs: Math.round(performance.now() - startedAt), method: request.method, route, status, workspaceId: details.workspaceId });

		try {
			const response = await handler(request, context, details);
			const fields = entry(response.status);
			if (response.status >= 500) log.error(fields, 'request failed');
			else if (response.status >= 400) log.warn(fields, 'request rejected');
			else log.info(fields, 'request completed');
			return response;
		} catch (thrown) {
			log.error({ ...entry(500), err: thrown }, 'request failed');
			return httpErrorResponse('internal_error', 'Unexpected error.');
		}
	};
}
