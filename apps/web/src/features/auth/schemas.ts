/**
 * Zod schemas of the auth forms and pages. Form schemas are built with the
 * `t` function so the validation messages shown under the fields are translated.
 *
 * @module
 */

import { OTP_LENGTH } from '@templr/auth/sign-in-methods';
import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/** Longest name accepted on sign-up. */
export const MAX_NAME_LENGTH = 100;

function emailField(t: Translator) {
	return z.email({ error: t('auth.validation.emailInvalid') });
}

/** Sign in: the email the code is sent to. */
export function signInSchema(t: Translator) {
	return z.object({ email: emailField(t) });
}

/** Values of the sign-in form. */
export type SignInValues = z.infer<ReturnType<typeof signInSchema>>;

/** Sign up: the name of the new account and the email the code is sent to. */
export function signUpSchema(t: Translator) {
	return z.object({
		email: emailField(t),
		name: z
			.string()
			.trim()
			.min(1, { error: t('auth.validation.nameRequired') })
			.max(MAX_NAME_LENGTH, { error: t('auth.validation.nameTooLong', { max: MAX_NAME_LENGTH }) }),
	});
}

/** Values of the sign-up form. */
export type SignUpValues = z.infer<ReturnType<typeof signUpSchema>>;

/** Enter the emailed code. */
export function verifySchema(t: Translator) {
	return z.object({
		code: z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), { error: t('auth.validation.codeInvalid', { length: OTP_LENGTH }) }),
	});
}

/** Values of the verify form. */
export type VerifyValues = z.infer<ReturnType<typeof verifySchema>>;

/** A search param value as Next.js passes it to a page. */
type SearchParam = string | readonly string[] | undefined;

/**
 * The email address in a search param, or `undefined` when it is missing or invalid.
 *
 * @param value - The `email` search param.
 */
export function readEmailParam(value: SearchParam): string | undefined {
	const parsed = z.email().safeParse(value);
	return parsed.success ? parsed.data : undefined;
}

/**
 * The name in a search param (set by sign-up), or `undefined` when it is missing or invalid.
 *
 * @param value - The `name` search param.
 */
export function readNameParam(value: SearchParam): string | undefined {
	const parsed = z.string().trim().min(1).max(MAX_NAME_LENGTH).safeParse(value);
	return parsed.success ? parsed.data : undefined;
}

/**
 * The OAuth error Better Auth adds to the sign-in URL, or `undefined`.
 *
 * @param value - The `error` search param.
 */
export function readErrorParam(value: SearchParam): string | undefined {
	const parsed = z.string().min(1).safeParse(value);
	return parsed.success ? parsed.data : undefined;
}
