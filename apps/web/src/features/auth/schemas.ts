/**
 * Zod schemas of the auth forms. Each one is built with the `t` function so
 * the validation messages shown under the fields are translated.
 *
 * @module
 */

import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, OTP_LENGTH } from '@templr/auth/password';
import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/** Why a one-time code was emailed: the verify page acts on it. */
export const OTP_PURPOSES = ['sign-in', 'email-verification'] as const;

/** Schema of the `purpose` search param of the verify page. */
export const otpPurposeSchema = z.enum(OTP_PURPOSES);

/** Why a one-time code was emailed. */
export type OtpPurpose = z.infer<typeof otpPurposeSchema>;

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
 * The code purpose in a search param, or `undefined` when it is missing or invalid.
 *
 * @param value - The `purpose` search param.
 */
export function readPurposeParam(value: SearchParam): OtpPurpose | undefined {
	const parsed = otpPurposeSchema.safeParse(value);
	return parsed.success ? parsed.data : undefined;
}

function emailField(t: Translator) {
	return z.email({ error: t('auth.validation.emailInvalid') });
}

function passwordField(t: Translator) {
	return z
		.string()
		.min(MIN_PASSWORD_LENGTH, { error: t('auth.validation.passwordTooShort', { min: MIN_PASSWORD_LENGTH }) })
		.max(MAX_PASSWORD_LENGTH, { error: t('auth.validation.passwordTooLong', { max: MAX_PASSWORD_LENGTH }) });
}

function codeField(t: Translator) {
	return z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), { error: t('auth.validation.codeInvalid', { length: OTP_LENGTH }) });
}

/** Sign in with email and password. The password is only required: its rules apply when it is set. */
export function signInSchema(t: Translator) {
	return z.object({
		email: emailField(t),
		password: z.string().min(1, { error: t('auth.validation.passwordRequired') }),
	});
}

/** Values of the sign-in form. */
export type SignInValues = z.infer<ReturnType<typeof signInSchema>>;

/** Create an account. */
export function signUpSchema(t: Translator) {
	return z
		.object({
			confirmPassword: z.string(),
			email: emailField(t),
			name: z
				.string()
				.trim()
				.min(1, { error: t('auth.validation.nameRequired') }),
			password: passwordField(t),
		})
		.refine(values => values.password === values.confirmPassword, { error: t('auth.validation.passwordMismatch'), path: ['confirmPassword'] });
}

/** Values of the sign-up form. */
export type SignUpValues = z.infer<ReturnType<typeof signUpSchema>>;

/** Request a password reset code, or a sign-in code. */
export function emailSchema(t: Translator) {
	return z.object({ email: emailField(t) });
}

/** Values of a form with only an email. */
export type EmailValues = z.infer<ReturnType<typeof emailSchema>>;

/** Reset the password with the emailed code. */
export function resetPasswordSchema(t: Translator) {
	return z
		.object({
			code: codeField(t),
			confirmPassword: z.string(),
			password: passwordField(t),
		})
		.refine(values => values.password === values.confirmPassword, { error: t('auth.validation.passwordMismatch'), path: ['confirmPassword'] });
}

/** Values of the reset password form. */
export type ResetPasswordValues = z.infer<ReturnType<typeof resetPasswordSchema>>;

/** Enter the emailed code. */
export function verifySchema(t: Translator) {
	return z.object({ code: codeField(t) });
}

/** Values of the verify form. */
export type VerifyValues = z.infer<ReturnType<typeof verifySchema>>;
