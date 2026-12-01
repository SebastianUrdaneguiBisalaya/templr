import { describe, expect, test } from 'bun:test';
import { resetPasswordPath, verifyPath } from './paths';

describe('auth paths', () => {
	test('encode the email and the purpose', () => {
		expect(verifyPath('ada+1@example.com', 'sign-in')).toBe('/auth/verify?email=ada%2B1%40example.com&purpose=sign-in');
		expect(resetPasswordPath('ada@example.com')).toBe('/auth/reset-password?email=ada%40example.com');
	});
});
