import { describe, expect, test } from 'bun:test';
import { verifyPath } from './paths';

describe('verifyPath', () => {
	test('encodes the email', () => {
		expect(verifyPath('ada+1@example.com')).toBe('/auth/verify?email=ada%2B1%40example.com');
	});

	test('adds the sign-up name when given', () => {
		expect(verifyPath('ada@example.com', 'Ada Lovelace')).toBe('/auth/verify?email=ada%40example.com&name=Ada+Lovelace');
	});
});
