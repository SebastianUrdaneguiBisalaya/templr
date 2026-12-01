/**
 * Keeps accounts created with Google away from email codes: requesting or
 * using a code for one fails with {@link GOOGLE_ACCOUNT_ERROR}, so no code is
 * sent and no session is created. See `sign-in-methods.ts`.
 *
 * @module
 */

import { APIError, createAuthMiddleware } from 'better-auth/api';
import { EMAIL_CODE_PATHS, emailCodeBodySchema, GOOGLE_ACCOUNT_ERROR, usesGoogle } from './sign-in-methods';

/** The `hooks.before` middleware of the Better Auth configuration. */
export const rejectEmailCodeForGoogleAccounts = createAuthMiddleware(async ctx => {
	if (!EMAIL_CODE_PATHS.has(ctx.path)) return;
	const body = emailCodeBodySchema.safeParse(ctx.body);
	if (!body.success) return;
	const found = await ctx.context.internalAdapter.findUserByEmail(body.data.email, { includeAccounts: true });
	if (found && usesGoogle(found.accounts)) {
		throw APIError.from('FORBIDDEN', { code: GOOGLE_ACCOUNT_ERROR, message: 'This account signs in with Google.' });
	}
});
