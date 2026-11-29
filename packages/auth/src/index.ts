/**
 * `@templr/auth`: Better Auth server for Templr and session helpers.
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
 * // Any protected route: read the session first.
 * const session = await requireSession(request.headers);
 * if (!session.ok) return toResponse(session.error);
 * ```
 *
 * @packageDocumentation
 */

export { type Auth, auth, type Session } from './authentication/auth';
export { requireSession } from './authentication/session';
export { AuthError, type AuthErrorCode, type AuthFailure, type AuthResult, type AuthSuccess } from './errors';
