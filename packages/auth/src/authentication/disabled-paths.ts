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
 * @module
 */

import { PASSWORD_RESET_PATHS } from './sign-in-methods';

/** The disabled Better Auth endpoint paths. The password reset ones are off because there are no passwords (`sign-in-methods.ts`); profile updates go through `profile/manage.ts`. */
export const DISABLED_AUTH_PATHS = ['/api-key/create', '/api-key/update', '/api-key/list', '/api-key/delete', '/update-user', '/change-email', ...PASSWORD_RESET_PATHS] as const;
