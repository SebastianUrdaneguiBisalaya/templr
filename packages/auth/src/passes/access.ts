/**
 * The access pass: proof, signed with the Better Auth secret, that a user had
 * access to the cloud a few minutes ago. The proxy keeps it in a cookie to
 * send users without access to the checkout before rendering a page, without
 * reading the database on every request. Pages and operations still check
 * access themselves.
 *
 * @module
 */

import { env } from '../authentication/env';
import { issuePass, type PassKey, verifyPass } from './pass';

/** How long an access pass is trusted: a user who loses access may keep it this long, only in the proxy. */
export const ACCESS_PASS_SECONDS = 5 * 60;

const ACCESS_PASS_KEY: PassKey = { purpose: 'cloud-access', secret: env.BETTER_AUTH_SECRET };

/**
 * Issues an access pass for a user who has access, valid for {@link ACCESS_PASS_SECONDS}.
 *
 * @param userId - The user, from the session.
 */
export function issueAccessPass(userId: string): string {
	return issuePass(ACCESS_PASS_KEY, userId, ACCESS_PASS_SECONDS);
}

/**
 * Whether an access pass was issued for this user and has not expired.
 *
 * @param pass - The pass, e.g. from a cookie.
 * @param userId - The user, from the session.
 */
export function verifyAccessPass(pass: string, userId: string): boolean {
	return verifyPass(ACCESS_PASS_KEY, pass, userId);
}
