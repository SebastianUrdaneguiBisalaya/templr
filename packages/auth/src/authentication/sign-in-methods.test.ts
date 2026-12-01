import { describe, expect, test } from 'bun:test';
import { accountOptions, EMAIL_CODE_PATHS, emailCodeBodySchema, GOOGLE_PROVIDER_ID, PASSWORD_RESET_PATHS, usesGoogle } from './sign-in-methods';

describe('accountOptions', () => {
	test('turns off automatic linking, so an email code account cannot sign in with Google', () => {
		expect(accountOptions.accountLinking.enabled).toBe(false);
	});
});

describe('EMAIL_CODE_PATHS', () => {
	test('covers sending, checking and using a code', () => {
		expect([...EMAIL_CODE_PATHS].sort()).toEqual(['/email-otp/check-verification-otp', '/email-otp/send-verification-otp', '/email-otp/verify-email', '/sign-in/email-otp']);
	});

	test('does not overlap the disabled password reset paths', () => {
		for (const path of PASSWORD_RESET_PATHS) expect(EMAIL_CODE_PATHS.has(path)).toBe(false);
	});
});

describe('emailCodeBodySchema', () => {
	test('normalizes the email as Better Auth stores it', () => {
		expect(emailCodeBodySchema.parse({ email: '  Ada@Example.com ', type: 'sign-in' }).email).toBe('ada@example.com');
	});

	test('rejects a body without an email', () => {
		expect(emailCodeBodySchema.safeParse({ type: 'sign-in' }).success).toBe(false);
	});
});

describe('usesGoogle', () => {
	test('is true only when a Google account is linked', () => {
		expect(usesGoogle([{ providerId: GOOGLE_PROVIDER_ID }])).toBe(true);
		expect(usesGoogle([{ providerId: 'credential' }])).toBe(false);
		expect(usesGoogle([])).toBe(false);
	});
});
