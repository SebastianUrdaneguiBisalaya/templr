import { describe, expect, test } from 'bun:test';
import { ACCOUNT_NOT_LINKED_ERROR, GOOGLE_ACCOUNT_ERROR } from '@templr/auth/sign-in-methods';
import { getTranslator } from '@templr/i18n';
import { authErrorMessage, oauthErrorMessage } from './errors';

const t = getTranslator('en');

describe('authErrorMessage', () => {
	test('translates known codes', () => {
		expect(authErrorMessage({ code: GOOGLE_ACCOUNT_ERROR, status: 403 }, t)).toBe('This account signs in with Google. Use "Continue with Google".');
		expect(authErrorMessage({ code: 'INVALID_OTP', status: 400 }, t)).toBe('The code is not valid.');
		expect(authErrorMessage({ code: 'OTP_EXPIRED', status: 400 }, t)).toBe('The code expired. Request a new one.');
	});

	test('reports rate limiting whatever the code', () => {
		expect(authErrorMessage({ status: 429 }, t)).toBe('Too many requests. Wait a moment and try again.');
	});

	test('falls back to a generic message for unknown or inherited codes', () => {
		expect(authErrorMessage({ code: 'SOMETHING_NEW', status: 500 }, t)).toBe('Something went wrong. Please try again.');
		expect(authErrorMessage({ code: 'toString', status: 400 }, t)).toBe('Something went wrong. Please try again.');
		expect(authErrorMessage({ status: 500 }, t)).toBe('Something went wrong. Please try again.');
	});
});

describe('oauthErrorMessage', () => {
	test('explains that an email code account cannot use Google', () => {
		expect(oauthErrorMessage(ACCOUNT_NOT_LINKED_ERROR, t)).toBe('This account signs in with an email code, not with Google.');
	});

	test('falls back to a generic Google message', () => {
		expect(oauthErrorMessage('invalid_code', t)).toBe('We could not sign you in with Google. Please try again.');
	});
});
