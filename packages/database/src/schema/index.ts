/**
 * The schema the app and Better Auth use. The soft-deletable tables
 * (`SOFT_DELETE_TABLES`) are their live views (`live.ts`): queries never
 * return deleted rows and deletes are soft deletes. The tables themselves,
 * deleted rows included, are only in `tables.ts`.
 *
 * @module
 */

export { ASSET_STATUSES } from './assets';
export * from './audit';
export {
	account,
	invitation,
	jwks,
	oauthAccessToken,
	oauthClient,
	oauthClientAssertion,
	oauthClientResource,
	oauthConsent,
	oauthRefreshToken,
	oauthResource,
	organization,
	rateLimit,
	session,
	verification,
} from './auth';
export * from './billing';
export * from './live';
export * from './platform-templates';
export { LIVE_VIEW_PREFIX, SOFT_DELETE_TABLES, type SoftDeleteTable } from './soft-delete';
export * from './workspaces';
