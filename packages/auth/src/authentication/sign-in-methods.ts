/**
 * The two sign-in methods and the rule that keeps them apart. There are no
 * passwords: an account signs in either with an emailed code or with Google,
 * whichever created it.
 *
 * - **Email code**: `signIn.emailOtp` signs the user in, creating the account
 *   (already verified: the code proves the email) on first use.
 * - **Google**: signing in creates the account when needed.
 *
 * An account created with an email code cannot sign in with Google, because
 * automatic account linking is off (Better Auth redirects with
 * `error=account_not_linked`). An account created with Google cannot request
 * or use an email code: `email-code-guard.ts` answers with
 * {@link GOOGLE_ACCOUNT_ERROR}.
 *
 * This module has no server imports besides types, so the browser can import
 * {@link OTP_LENGTH} and the error codes.
 *
 * @module
 */

import type { BetterAuthOptions } from 'better-auth';
import { z } from 'zod';

/** Digits of every emailed code. */
export const OTP_LENGTH = 6;

/** Error code returned when an account created with Google asks for an email code. */
export const GOOGLE_ACCOUNT_ERROR = 'GOOGLE_ACCOUNT';

/** Query value Better Auth adds to the error URL when Google signs in to an account created with an email code. */
export const ACCOUNT_NOT_LINKED_ERROR = 'account_not_linked';

/** The provider id of Google accounts. */
export const GOOGLE_PROVIDER_ID = 'google';

/** The `account` option of the Better Auth configuration: no automatic linking between methods. */
export const accountOptions = {
	accountLinking: { enabled: false },
} as const satisfies BetterAuthOptions['account'];

/** The email OTP endpoints that send or check a code for an email address. */
export const EMAIL_CODE_PATHS: ReadonlySet<string> = new Set(['/email-otp/check-verification-otp', '/email-otp/send-verification-otp', '/email-otp/verify-email', '/sign-in/email-otp']);

/** The email OTP endpoints that reset a password, disabled because there are no passwords. */
export const PASSWORD_RESET_PATHS = ['/email-otp/request-password-reset', '/email-otp/reset-password', '/forget-password/email-otp'] as const;

/** The body of an email code request: only the email matters here, normalized as Better Auth stores it. */
export const emailCodeBodySchema = z.object({ email: z.string().trim().toLowerCase() });

/**
 * Whether an account was created with Google.
 *
 * @param accounts - The user's linked accounts.
 */
export function usesGoogle(accounts: readonly { readonly providerId: string }[]): boolean {
	return accounts.some(account => account.providerId === GOOGLE_PROVIDER_ID);
}
