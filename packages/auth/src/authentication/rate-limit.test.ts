import { describe, expect, test } from 'bun:test';
import { authRateLimit, DEFAULT_AUTH_RATE_LIMIT, OTP_RATE_LIMITS, PASSWORD_RATE_LIMITS } from './rate-limit';

/** Requests allowed per second, to compare rules with different windows. */
const rate = (rule: { readonly max: number; readonly window: number }) => rule.max / rule.window;

describe('authRateLimit', () => {
	test('is stored in the database and enabled in every environment', () => {
		expect(authRateLimit.storage).toBe('database');
		expect(authRateLimit.enabled).toBe(true);
	});

	test('limits the email OTP and the email and password endpoints', () => {
		expect(Object.keys(authRateLimit.customRules).sort()).toEqual([
			'/email-otp/check-verification-otp',
			'/email-otp/request-password-reset',
			'/email-otp/reset-password',
			'/email-otp/send-verification-otp',
			'/email-otp/verify-email',
			'/sign-in/email',
			'/sign-in/email-otp',
			'/sign-up/email',
		]);
	});

	test('makes every custom rule stricter than the default', () => {
		for (const rule of Object.values({ ...OTP_RATE_LIMITS, ...PASSWORD_RATE_LIMITS })) {
			expect(rule.max).toBeLessThan(DEFAULT_AUTH_RATE_LIMIT.max);
			expect(rate(rule)).toBeLessThan(rate(DEFAULT_AUTH_RATE_LIMIT));
		}
	});
});
