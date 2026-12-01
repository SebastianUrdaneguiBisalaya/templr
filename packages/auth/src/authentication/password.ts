/**
 * Email and password sign-in. Addresses are verified with an email OTP code
 * (the email OTP plugin replaces the default verification link), and
 * passwords are reset with an email OTP code as well.
 *
 * @module
 */

import type { BetterAuthOptions } from 'better-auth';

/** Digits of every emailed one-time code (sign-in, verification and password reset). */
export const OTP_LENGTH = 6;

/** Shortest password accepted. */
export const MIN_PASSWORD_LENGTH = 8;

/** Longest password accepted. */
export const MAX_PASSWORD_LENGTH = 128;

/** The `emailAndPassword` option of the Better Auth configuration. */
export const emailAndPasswordOptions = {
	enabled: true,
	maxPasswordLength: MAX_PASSWORD_LENGTH,
	minPasswordLength: MIN_PASSWORD_LENGTH,
	/** No session until the address is verified with the emailed code. */
	requireEmailVerification: true,
	/** A reset signs out every other device. */
	revokeSessionsOnPasswordReset: true,
} as const satisfies BetterAuthOptions['emailAndPassword'];

/** The `emailVerification` option of the Better Auth configuration. */
export const emailVerificationOptions = {
	/** Verifying the code signs the user in. */
	autoSignInAfterVerification: true,
	/** An unverified user who signs in gets a new code. */
	sendOnSignIn: true,
	sendOnSignUp: true,
} as const satisfies BetterAuthOptions['emailVerification'];
