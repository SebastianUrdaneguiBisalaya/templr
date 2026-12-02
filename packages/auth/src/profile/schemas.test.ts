import { describe, expect, test } from 'bun:test';
import { canChangeAvatar, MAX_PROFILE_NAME_LENGTH, signInMethodOf, updateProfileInputSchema } from './schemas';

describe('signInMethodOf', () => {
	test('a Google account signs in with Google', () => {
		expect(signInMethodOf([{ providerId: 'google' }])).toBe('google');
	});

	test('any other account signs in with an email code', () => {
		expect(signInMethodOf([{ providerId: 'credential' }])).toBe('email_code');
		expect(signInMethodOf([])).toBe('email_code');
	});
});

describe('canChangeAvatar', () => {
	test('only email code accounts change their avatar', () => {
		expect(canChangeAvatar('email_code')).toBe(true);
		expect(canChangeAvatar('google')).toBe(false);
	});
});

describe('updateProfileInputSchema', () => {
	test('trims the name', () => {
		expect(updateProfileInputSchema.parse({ name: '  Ada  ' })).toEqual({ name: 'Ada' });
	});

	test('rejects an empty or too long name', () => {
		expect(updateProfileInputSchema.safeParse({ name: '   ' }).success).toBe(false);
		expect(updateProfileInputSchema.safeParse({ name: 'a'.repeat(MAX_PROFILE_NAME_LENGTH + 1) }).success).toBe(false);
	});

	test('ignores any other field, such as the email', () => {
		expect(updateProfileInputSchema.parse({ email: 'new@example.com', name: 'Ada' })).toEqual({ name: 'Ada' });
	});
});
