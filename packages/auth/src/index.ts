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
 * ```
 *
 * @packageDocumentation
 */

export { type Auth, auth, type Session } from './authentication/auth';
export { requireSession } from './authentication/session';
export { ACCEPT_INVITATION_PATH, INVITATION_EXPIRES_IN_SECONDS, invitationUrl } from './authorization/invitation';
export { CREATOR_ROLE, can, isWorkspaceRole, parseRoles, WORKSPACE_ROLES, WORKSPACE_STATEMENTS, type WorkspacePermission, type WorkspaceRole } from './authorization/permissions';
export { decideAccess, requireWorkspaceAccess, type WorkspaceAccess } from './authorization/workspace-access';
export { AuthError, type AuthErrorCode, type AuthFailure, type AuthResult, type AuthSuccess } from './errors';
