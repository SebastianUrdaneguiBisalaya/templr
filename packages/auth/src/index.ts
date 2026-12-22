/**
 * `@templr/auth`: Better Auth server for Templr, session helpers and workspace
 * authorization (workspaces are Better Auth organizations).
 * Use `@templr/auth/client` in the browser.
 *
 * @example
 * ```ts
 * // app/api/auth/[...all]/route.ts
 * import { auth } from '@templr/auth';
 * import { toNextJsHandler } from 'better-auth/next-js';
 *
 * export const { GET, POST } = toNextJsHandler(auth);
 *
 * // Any workspace route: session first, then access, then filter by workspaceId.
 * const session = await requireSession(request.headers);
 * if (!session.ok) return toResponse(session.error);
 * const access = await requireWorkspaceAccess(session.data.user.id, workspaceId, { template: ['update'] });
 * if (!access.ok) return toResponse(access.error);
 *
 * // Public API routes: authenticate the API key instead of the session.
 * const key = await requireApiKey(request.headers, { template: ['read'] });
 * if (!key.ok) return toResponse(key.error);
 *
 * // The MCP server: an OAuth access token or an API key.
 * const caller = await requireMcpAccess(request);
 * if (!caller.ok) return toResponse(caller.error);
 * ```
 *
 * @packageDocumentation
 */

export { type ApiKeyExpiration, apiKeyExpirationSchema, EXPIRATION_PRESET_DAYS, expiresInSeconds, MAX_EXPIRATION_DAYS, MIN_EXPIRATION_DAYS } from './api-keys/expiration';
export { type ApiKeySummary, listWorkspaceApiKeys, listWorkspaceApiKeysPage, type RevokedApiKey, revokeWorkspaceApiKey, toApiKeySummary } from './api-keys/list';
export { type CreateApiKeyInput, type CreatedApiKey, createApiKeyInputSchema, createWorkspaceApiKey, setApiKeyRateLimit } from './api-keys/manage';
export { fromKeyFields, MAX_RATE_LIMIT_REQUESTS, MAX_RATE_LIMIT_WINDOW_SECONDS, NO_RATE_LIMIT, type RateLimit, rateLimitSchema } from './api-keys/rate-limit';
export { API_KEY_HEADER, API_KEY_PREFIX, readApiKey } from './api-keys/request';
export {
	API_KEY_GRANTS,
	API_KEY_SCOPES,
	type ApiKeyGrant,
	type ApiKeyScope,
	apiKeyGrantSchema,
	apiKeyScopeSchema,
	GRANT_REQUIREMENTS,
	grantsOf,
	permissionsOf,
	scopeAllows,
	scopeOf,
} from './api-keys/scopes';
export { getWorkspaceRateLimit, setWorkspaceRateLimit } from './api-keys/settings';
export { type ApiKeyAccess, requireApiKey } from './api-keys/verify';
export { listWorkspaceAuditEvents } from './audit/list';
export { type Auth, auth, type Session } from './authentication/auth';
export { googleClient } from './authentication/env';
export { type PublicUser, type SessionUserFields, toPublicUser } from './authentication/public-user';
export { requireSession } from './authentication/session';
export { ACCEPT_INVITATION_PATH, INVITATION_EXPIRES_IN_SECONDS, invitationUrl } from './authorization/invitation';
export {
	CREATOR_ROLE,
	can,
	isWorkspaceRole,
	parseRoles,
	ROLE_PERMISSIONS,
	WORKSPACE_ROLES,
	WORKSPACE_STATEMENTS,
	type WorkspacePermission,
	type WorkspacePermissionString,
	type WorkspaceRole,
} from './authorization/permissions';
export { decideAccess, requireWorkspaceAccess, type WorkspaceAccess } from './authorization/workspace-access';
export { AuthError, type AuthErrorCode, type AuthFailure, type AuthResult, type AuthSuccess } from './errors';
export { type AccessTokenClaims, accessTokenClaimsSchema, canWriteTemplates, credentialKindOf, decideOAuthAccess, type McpCredentialKind, type OAuthAccessDecision } from './mcp/access';
export { type McpAccess, requireMcpAccess } from './mcp/authenticate';
export { type ConnectedApp, listConnectedApps, type RevokedConnectedApp, revokeConnectedApp } from './mcp/connected-apps';
export {
	type ApproveOAuthConsentInput,
	approveOAuthConsent,
	approveOAuthConsentInputSchema,
	type ConsentClient,
	type ConsentWorkspace,
	denyOAuthConsent,
	getOAuthConsentRequest,
	type OAuthConsentRedirect,
	type OAuthConsentRequest,
} from './mcp/consent';
export { MCP_RESOURCE_METADATA_URL, MCP_SERVER_URL, oauthDiscovery, openIdConfiguration } from './mcp/discovery';
export {
	accessOfScopes,
	approvableAccesses,
	MCP_PATH,
	MCP_SCOPES,
	mcpResourceMetadataUrlOf,
	mcpResourceOf,
	OAUTH_CONSENT_PAGE,
	OAUTH_LOGIN_PAGE,
	OAUTH_SCOPES,
	scopesForAccess,
	WORKSPACE_CLAIM,
} from './mcp/oauth';
export { ACCESS_PASS_SECONDS, issueAccessPass, verifyAccessPass } from './passes/access';
export { checkAccountDeletion, type DeletedAccount, deleteAccount } from './profile/delete';
export { type WorkspaceMembership, workspacesBlockingDeletion } from './profile/deletion';
export { getProfile, type Profile, type ReplacedImage, setProfileImage, updateProfile } from './profile/manage';
export { canChangeAvatar, MAX_PROFILE_NAME_LENGTH, type SignInMethod, signInMethodOf, type UpdateProfileInput, updateProfileInputSchema } from './profile/schemas';
export { fromApiError } from './workspaces/errors';
export {
	type AcceptedInvitation,
	acceptWorkspaceInvitation,
	cancelWorkspaceInvitation,
	createWorkspace,
	getWorkspaceInvitation,
	type InvitationPreview,
	inviteWorkspaceMember,
	listWorkspaceInvitations,
	listWorkspaceMembers,
	type RemovedMember,
	removeWorkspaceMember,
	type TransferredOwnership,
	transferWorkspaceOwnership,
	updateMemberRole,
	updateWorkspace,
	type Workspace,
	type WorkspaceCaller,
	type WorkspaceInvitation,
	type WorkspaceMember,
} from './workspaces/manage';
export { listWorkspaceMembersPage } from './workspaces/members';
export {
	ASSIGNABLE_ROLES,
	type AssignableRole,
	assignableRoleSchema,
	type CreateWorkspaceInput,
	createWorkspaceInputSchema,
	type InviteMemberInput,
	inviteMemberInputSchema,
	MAX_WORKSPACE_NAME_LENGTH,
	slugFor,
	toUserWorkspace,
	type UpdateWorkspaceInput,
	type UserWorkspace,
	updateWorkspaceInputSchema,
	workspaceRoleSchema,
} from './workspaces/schemas';
export { listUserWorkspaces, setActiveWorkspace } from './workspaces/switch';
