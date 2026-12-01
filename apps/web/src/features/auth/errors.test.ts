import { describe, expect, test } from 'bun:test';
import { getTranslator } from '@templr/i18n';
import { authErrorMessage } from './errors';

const t = getTranslator('en');

describe('authErrorMessage', () => {
	test('translates known Better Auth codes', () => {
		expect(authErrorMessage({ code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 }, t)).toBe('The email or password is incorrect.');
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
