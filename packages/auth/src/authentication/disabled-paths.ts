/**
 * Better Auth endpoints turned off. API keys are managed on the server only
 * (`api-keys/manage.ts`, `api-keys/list.ts`):
 *
 * - `create` and `update`: the scope and the rate limit are server-only
 *   fields, and updating from the client could extend the expiration, which
 *   is fixed at creation.
 * - `list` and `delete`: `listWorkspaceApiKeys` and `revokeWorkspaceApiKey`
 *   already do this, filtered by workspace and recorded in the audit log;
 *   a second path would bypass both.
 *
 * - `/update-user`: profile changes go through `profile/manage.ts`, which
 *   keeps Google accounts from changing their avatar; this endpoint would
 *   let any account set any name or image.
 * - `/change-email`: the email of an account never changes.
 *
 * - The email OTP password reset endpoints: there are no passwords, and
 *   resetting one would add a password to any account, Google ones included.
 *
 * - `/organization/create`, `/organization/invite-member` and
 *   `/organization/update-member-role`: workspaces, invitations and roles go
 *   through `workspaces/manage.ts`, called by the operations that check the
 *   plan quotas in the cloud; calling Better Auth directly would bypass them.
 *
 * - `/token`: the JWT plugin only signs MCP access tokens; a JWT for the
 *   session is not needed.
 * - The OAuth client and consent management endpoints: MCP clients register
 *   themselves, and connected apps are listed and revoked through
 *   `mcp/connected-apps.ts`, which also revokes their tokens.
 *
 * @module
 */

import { PASSWORD_RESET_PATHS } from './sign-in-methods';

/** The organization endpoints that create workspaces or add editors; the server calls them through `auth.api` after the quota checks. */
const ORGANIZATION_WRITE_PATHS = ['/organization/create', '/organization/invite-member', '/organization/update-member-role'] as const;

/** The OAuth client and consent management endpoints; see the module comment. */
const OAUTH_MANAGEMENT_PATHS = [
	'/oauth2/create-client',
	'/oauth2/get-client',
	'/oauth2/get-clients',
	'/oauth2/update-client',
	'/oauth2/delete-client',
	'/oauth2/client/rotate-secret',
	'/oauth2/get-consent',
	'/oauth2/get-consents',
	'/oauth2/update-consent',
	'/oauth2/delete-consent',
] as const;

/** The disabled Better Auth endpoint paths. The password reset ones are off because there are no passwords (`sign-in-methods.ts`); profile updates go through `profile/manage.ts`. */
export const DISABLED_AUTH_PATHS = [
	'/api-key/create',
	'/api-key/update',
	'/api-key/list',
	'/api-key/delete',
	'/update-user',
	'/change-email',
	...PASSWORD_RESET_PATHS,
	...ORGANIZATION_WRITE_PATHS,
	'/token',
	...OAUTH_MANAGEMENT_PATHS,
] as const;
