import { describe, expect, test } from 'bun:test';
import { isAuthPath, verifyPath } from './paths';

describe('verifyPath', () => {
	test('encodes the email', () => {
		expect(verifyPath('ada+1@example.com')).toBe('/auth/verify?email=ada%2B1%40example.com');
	});

	test('adds the sign-up name when given', () => {
		expect(verifyPath('ada@example.com', 'Ada Lovelace')).toBe('/auth/verify?email=ada%40example.com&name=Ada+Lovelace');
	});
});

describe('isAuthPath', () => {
	test('matches the auth pages with or without a locale', () => {
		expect(isAuthPath('/auth/sign-in')).toBe(true);
		expect(isAuthPath('/es/auth/verify')).toBe(true);
		expect(isAuthPath('/auth')).toBe(true);
	});

	test('ignores other pages', () => {
		expect(isAuthPath('/')).toBe(false);
		expect(isAuthPath('/es')).toBe(false);
		expect(isAuthPath('/authors')).toBe(false);
		expect(isAuthPath('/templates/auth')).toBe(false);
	});
});
