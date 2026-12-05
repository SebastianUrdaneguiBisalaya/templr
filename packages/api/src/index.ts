/**
 * `@templr/api`: the backend behind the web app's route handlers and server
 * actions.
 *
 * - **HTTP** (`http/`): JSON bodies, CORS, the API error format, security
 *   headers, request logging, the route wrapper and the health check.
 * - **REST API v1** (`v1/`): every route handler ({@link V1_ROUTES}), the
 *   request and response schemas and the OpenAPI document.
 * - **Actions** (`actions/`): the result type of server actions and the
 *   session runners.
 * - **Operations** (`api-keys/`, `assets/`, `audit/`, `billing/`, `brand-kits/`, `components/`, `connected-apps/`, `templates/`,
 *   `workspaces/`): what the server actions do, with their dependencies
 *   injected so the web app passes the session and cache.
 *
 * @example
 * ```ts
 * // app/api/v1/templates/route.ts
 * import { V1_ROUTES } from '@templr/api';
 *
 * export const { GET, OPTIONS } = V1_ROUTES['/api/v1/templates'];
 * ```
 *
 * @packageDocumentation
 */

export { type ActionError, type ActionErrorCode, type ActionResult, invalidInput, SERVER_ERROR_MESSAGE, toActionError, toActionResult } from './actions/result';
export { type PackageResult, type Runner, type SessionDeps, sessionRunners } from './actions/run';
export { type ApiKeyListQueryInput, type ApiKeyOperations, type ApiKeyOperationsDeps, type ApiKeysApi, apiKeyOperations } from './api-keys/operations';
export { type AssetListQueryInput, type AssetOperations, type AssetOperationsDeps, type AssetsApi, assetOperations } from './assets/operations';
export { type AuditApi, type AuditListQueryInput, type AuditOperationsDeps, auditOperations } from './audit/operations';
export { type CurrentUserResult, type HasAccess, requireAccess } from './billing/access';
export { type BillingApi, type BillingOperations, type BillingOperationsDeps, billingOperations } from './billing/operations';
export { type BillingReceiptsDeps, billingReceiptsResponse } from './billing/receipts';
export { type BillingTiersDeps, billingTiersResponse } from './billing/tiers';
export { type AfterResponse, type BillingWebhookDeps, billingWebhookResponse } from './billing/webhook';
export { type BrandKitOperations, type BrandKitOperationsDeps, type BrandKitsApi, brandKitOperations } from './brand-kits/operations';
export { type ComponentListQueryInput, type ComponentOperations, type ComponentOperationsDeps, type ComponentsApi, componentOperations } from './components/operations';
export { type ConnectedAppOperations, type ConnectedAppOperationsDeps, type ConnectedAppsApi, connectedAppOperations } from './connected-apps/operations';
export { type JsonBody, MAX_BODY_BYTES, readJsonBody } from './http/body';
export { type CorsOrigins, corsHeaders, isOriginAllowed, PREFLIGHT_MAX_AGE_SECONDS, parseCorsOrigins, preflightHeaders } from './http/cors';
export { healthResponse } from './http/health';
export { type LoggedHandler, type RequestLog, withRequestLog } from './http/request-log';
export { API_ERROR_STATUS, type ApiErrorBody, type ApiErrorCode, errorResponse, type HttpErrorCode, httpErrorResponse, invalidInputResponse, statusOf } from './http/responses';
export { type ApiRouteOptions, apiRoute, preflightRoute } from './http/route';
export { SECURITY_HEADERS, withHeaders } from './http/security-headers';
export { THUMBNAIL_HEADERS, THUMBNAIL_MAX_AGE_SECONDS, thumbnailResponse } from './http/thumbnail';
export { type ProfileApi, type ProfileOperations, type ProfileOperationsDeps, profileOperations } from './profile/operations';
export {
	type BrowseQueryInput,
	type ListQueryInput,
	type PreviewValues,
	type TemplateOperations,
	type TemplateOperationsDeps,
	type TemplatesApi,
	templateOperations,
	type VersionListQueryInput,
} from './templates/operations';
export type { IdRouteContext, StaticRouteContext } from './v1/context';
export { buildOpenApiDocument, type OpenApiDocument } from './v1/openapi';
export { V1_ROUTES, type V1RoutePattern } from './v1/routes';
export { type MemberListQueryInput, type WorkspaceOperations, type WorkspaceOperationsDeps, type WorkspacesApi, workspaceOperations } from './workspaces/operations';
