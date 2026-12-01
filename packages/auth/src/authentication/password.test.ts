import { describe, expect, test } from 'bun:test';
import { emailAndPasswordOptions, emailVerificationOptions, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from './password';

describe('emailAndPasswordOptions', () => {
	test('enables email and password and requires a verified email', () => {
		expect(emailAndPasswordOptions.enabled).toBe(true);
		expect(emailAndPasswordOptions.requireEmailVerification).toBe(true);
	});

	test('bounds the password length', () => {
		expect(emailAndPasswordOptions.minPasswordLength).toBe(MIN_PASSWORD_LENGTH);
		expect(emailAndPasswordOptions.maxPasswordLength).toBe(MAX_PASSWORD_LENGTH);
		expect(MIN_PASSWORD_LENGTH).toBeGreaterThanOrEqual(8);
	});

	test('signs out every other device after a reset', () => {
		expect(emailAndPasswordOptions.revokeSessionsOnPasswordReset).toBe(true);
	});
});

describe('emailVerificationOptions', () => {
	test('sends a code on sign-up and on unverified sign-in, and signs in after verifying', () => {
		expect(emailVerificationOptions.sendOnSignUp).toBe(true);
		expect(emailVerificationOptions.sendOnSignIn).toBe(true);
		expect(emailVerificationOptions.autoSignInAfterVerification).toBe(true);
	});
});
