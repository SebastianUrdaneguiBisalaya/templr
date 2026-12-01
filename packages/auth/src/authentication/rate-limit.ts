/**
 * Rate limiting of the Better Auth endpoints (`/api/auth/*`), by client IP.
 * Counters are stored in PostgreSQL, so they survive restarts and are shared
 * by every instance. API keys have their own limits (`api-keys/rate-limit.ts`).
 *
 * @module
 */

import type { BetterAuthOptions } from 'better-auth';

/** A limit: at most `max` requests per `window` seconds. */
export interface AuthRateLimitRule {
	readonly max: number;
	readonly window: number;
}

/** Every auth endpoint not listed in {@link OTP_RATE_LIMITS} or {@link PASSWORD_RATE_LIMITS}: 100 requests per minute. */
export const DEFAULT_AUTH_RATE_LIMIT: AuthRateLimitRule = { max: 100, window: 60 };

/**
 * The email OTP endpoints, stricter than {@link DEFAULT_AUTH_RATE_LIMIT}:
 * sending is limited to avoid flooding inboxes and the mail provider, and
 * verifying is limited over a longer window to stop guessing codes.
 */
export const OTP_RATE_LIMITS = {
	'/email-otp/check-verification-otp': { max: 5, window: 300 },
	'/email-otp/send-verification-otp': { max: 3, window: 60 },
	'/email-otp/verify-email': { max: 5, window: 300 },
	'/sign-in/email-otp': { max: 5, window: 300 },
} as const satisfies Readonly<Record<string, AuthRateLimitRule>>;

/**
 * The email and password endpoints, stricter than {@link DEFAULT_AUTH_RATE_LIMIT}:
 * signing in is limited to slow down password guessing, signing up and
 * requesting a reset send emails, and resetting checks a one-time code.
 */
export const PASSWORD_RATE_LIMITS = {
	'/email-otp/request-password-reset': { max: 3, window: 60 },
	'/email-otp/reset-password': { max: 5, window: 300 },
	'/sign-in/email': { max: 10, window: 300 },
	'/sign-up/email': { max: 3, window: 60 },
} as const satisfies Readonly<Record<string, AuthRateLimitRule>>;

/** The `rateLimit` option of the Better Auth configuration. */
export const authRateLimit = {
	customRules: { ...OTP_RATE_LIMITS, ...PASSWORD_RATE_LIMITS },
	/** Enabled in every environment, not only in production (Better Auth's default). */
	enabled: true,
	max: DEFAULT_AUTH_RATE_LIMIT.max,
	modelName: 'rateLimit',
	storage: 'database',
	window: DEFAULT_AUTH_RATE_LIMIT.window,
} as const satisfies BetterAuthOptions['rateLimit'];
