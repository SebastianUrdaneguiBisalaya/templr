import { describe, expect, test } from 'bun:test';
import { OTP_LENGTH } from '@templr/auth/sign-in-methods';
import { getTranslator } from '@templr/i18n';
import { MAX_NAME_LENGTH, readEmailParam, readErrorParam, readNameParam, signInSchema, signUpSchema, verifySchema } from './schemas';

const t = getTranslator('en');
const code = '1'.repeat(OTP_LENGTH);

/** The first error message of `path`, or `undefined` when it is valid. */
function errorAt(result: { readonly error?: { readonly issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[] } | undefined }, path: string) {
	return result.error?.issues.find(issue => issue.path.join('.') === path)?.message;
}

describe('signInSchema', () => {
	test('accepts a valid email', () => {
		expect(signInSchema(t).safeParse({ email: 'ada@example.com' }).success).toBe(true);
	});

	test('shows a translated message for an invalid email', () => {
		expect(errorAt(signInSchema(t).safeParse({ email: 'ada' }), 'email')).toBe('Enter a valid email.');
		expect(errorAt(signInSchema(getTranslator('es')).safeParse({ email: 'ada' }), 'email')).toBe('Ingresa un email válido.');
	});
});

describe('signUpSchema', () => {
	test('accepts a name and an email, trimming the name', () => {
		const parsed = signUpSchema(t).safeParse({ email: 'ada@example.com', name: '  Ada ' });
		expect(parsed.success && parsed.data.name).toBe('Ada');
	});

	test('requires a name of bounded length', () => {
		expect(errorAt(signUpSchema(t).safeParse({ email: 'ada@example.com', name: '   ' }), 'name')).toBe('Enter your name.');
		expect(errorAt(signUpSchema(t).safeParse({ email: 'ada@example.com', name: 'a'.repeat(MAX_NAME_LENGTH + 1) }), 'name')).toBe(`Use at most ${MAX_NAME_LENGTH} characters.`);
	});
});

describe('verifySchema', () => {
	test(`accepts exactly ${OTP_LENGTH} digits`, () => {
		expect(verifySchema(t).safeParse({ code }).success).toBe(true);
		expect(errorAt(verifySchema(t).safeParse({ code: code.slice(1) }), 'code')).toBe(`Enter the ${OTP_LENGTH}-digit code.`);
		expect(verifySchema(t).safeParse({ code: `${code.slice(1)}a` }).success).toBe(false);
	});
});

describe('search params', () => {
	test('reads a valid email and rejects anything else', () => {
		expect(readEmailParam('ada@example.com')).toBe('ada@example.com');
		expect(readEmailParam('ada')).toBeUndefined();
		expect(readEmailParam(undefined)).toBeUndefined();
		expect(readEmailParam(['ada@example.com'])).toBeUndefined();
	});

	test('reads an optional, bounded name', () => {
		expect(readNameParam(' Ada ')).toBe('Ada');
		expect(readNameParam('')).toBeUndefined();
		expect(readNameParam('a'.repeat(MAX_NAME_LENGTH + 1))).toBeUndefined();
	});

	test('reads the OAuth error', () => {
		expect(readErrorParam('account_not_linked')).toBe('account_not_linked');
		expect(readErrorParam(undefined)).toBeUndefined();
	});
});
