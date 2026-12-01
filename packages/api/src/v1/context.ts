/**
 * The route contexts the v1 handlers read. They match what Next.js passes to
 * a route handler (`RouteContext<'/api/v1/...'>`), so the web app can export
 * the handlers as they are.
 *
 * @module
 */

/** A route without dynamic segments. */
export type StaticRouteContext = object;

/** A route with an `[id]` segment. */
export interface IdRouteContext {
	readonly params: Promise<{ readonly id: string }>;
}
