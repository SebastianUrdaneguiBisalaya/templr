import { describe, expect, test } from 'bun:test';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, OTP_LENGTH } from '@templr/auth/password';
import { getTranslator } from '@templr/i18n';
import { readEmailParam, readPurposeParam, resetPasswordSchema, signInSchema, signUpSchema, verifySchema } from './schemas';

const t = getTranslator('en');
const code = '1'.repeat(OTP_LENGTH);
const password = 'a'.repeat(MIN_PASSWORD_LENGTH);

/** The first error message of `path`, or `undefined` when it is valid. */
function errorAt(result: { readonly success: boolean; readonly error?: { readonly issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[] } }, path: string) {
	return result.error?.issues.find(issue => issue.path.join('.') === path)?.message;
}

describe('signInSchema', () => {
	test('accepts an email and any non-empty password', () => {
		expect(signInSchema(t).safeParse({ email: 'ada@example.com', password: 'x' }).success).toBe(true);
	});

	test('shows translated messages for an invalid email and an empty password', () => {
		const result = signInSchema(t).safeParse({ email: 'ada', password: '' });
		expect(errorAt(result, 'email')).toBe('Enter a valid email.');
		expect(errorAt(result, 'password')).toBe('Enter your password.');
	});

	test('translates the messages to Spanish', () => {
		const result = signInSchema(getTranslator('es')).safeParse({ email: 'ada', password: 'x' });
		expect(errorAt(result, 'email')).toBe('Ingresa un email válido.');
	});
});

describe('signUpSchema', () => {
	const valid = { confirmPassword: password, email: 'ada@example.com', name: 'Ada', password };

	test('accepts a valid account', () => {
		expect(signUpSchema(t).safeParse(valid).success).toBe(true);
	});

	test('requires a name', () => {
		expect(errorAt(signUpSchema(t).safeParse({ ...valid, name: '   ' }), 'name')).toBe('Enter your name.');
	});

	test('bounds the password length', () => {
		const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1);
		const long = 'a'.repeat(MAX_PASSWORD_LENGTH + 1);
		expect(errorAt(signUpSchema(t).safeParse({ ...valid, confirmPassword: short, password: short }), 'password')).toBe(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
		expect(errorAt(signUpSchema(t).safeParse({ ...valid, confirmPassword: long, password: long }), 'password')).toBe(`Use at most ${MAX_PASSWORD_LENGTH} characters.`);
	});

	test('reports mismatched passwords on the confirmation field', () => {
		expect(errorAt(signUpSchema(t).safeParse({ ...valid, confirmPassword: `${password}x` }), 'confirmPassword')).toBe('The passwords do not match.');
	});
});

describe('verifySchema', () => {
	test(`accepts exactly ${OTP_LENGTH} digits`, () => {
		expect(verifySchema(t).safeParse({ code }).success).toBe(true);
		expect(verifySchema(t).safeParse({ code: code.slice(1) }).success).toBe(false);
		expect(verifySchema(t).safeParse({ code: `${code.slice(1)}a` }).success).toBe(false);
	});
});

describe('resetPasswordSchema', () => {
	test('needs a code and matching passwords', () => {
		expect(resetPasswordSchema(t).safeParse({ code, confirmPassword: password, password }).success).toBe(true);
		expect(errorAt(resetPasswordSchema(t).safeParse({ code, confirmPassword: 'other-password', password }), 'confirmPassword')).toBe('The passwords do not match.');
	});
});

describe('search params', () => {
	test('reads a valid email and rejects anything else', () => {
		expect(readEmailParam('ada@example.com')).toBe('ada@example.com');
		expect(readEmailParam('ada')).toBeUndefined();
		expect(readEmailParam(undefined)).toBeUndefined();
		expect(readEmailParam(['ada@example.com'])).toBeUndefined();
	});

	test('reads a known code purpose', () => {
		expect(readPurposeParam('sign-in')).toBe('sign-in');
		expect(readPurposeParam('email-verification')).toBe('email-verification');
		expect(readPurposeParam('forget-password')).toBeUndefined();
	});
});
