/**
 * Transactional emails sent by the auth flows, delivered with `@templr/mailing`.
 *
 * @module
 */

import { Mailer, type MailingResult, type SentEmail } from '@templr/mailing';
import { APIError } from 'better-auth/api';

/** Why a one-time code is being sent. */
export type OtpPurpose = 'sign-in' | 'email-verification' | 'forget-password' | 'change-email';

const OTP_SUBJECTS: Readonly<Record<OtpPurpose, string>> = {
	'change-email': 'Confirm your new email',
	'email-verification': 'Verify your email',
	'forget-password': 'Reset your password',
	'sign-in': 'Your sign-in code',
};

let mailer: MailingResult<Mailer> | undefined;

/** Creates the mailer on first use, so importing this module never fails. */
function getMailer(): MailingResult<Mailer> {
	mailer ??= Mailer.fromEnv();
	return mailer;
}

/**
 * Sends a one-time code. Throws an `APIError` when delivery fails so the auth
 * endpoint reports the failure instead of silently pretending the code was sent.
 *
 * @param email - The recipient.
 * @param otp - The one-time code.
 * @param purpose - Why the code is being sent; selects the subject.
 */
export async function sendOtpEmail(email: string, otp: string, purpose: OtpPurpose): Promise<void> {
	const result = await send(email, OTP_SUBJECTS[purpose], `Your Templr code is ${otp}. It expires in 5 minutes.`);
	if (!result.ok) {
		console.error('[auth] Failed to send OTP email:', result.error.code, result.error.issues);
		throw new APIError('INTERNAL_SERVER_ERROR', { message: 'We could not send the verification code. Please try again.' });
	}
}

/**
 * Sends the welcome email. Failures are logged and never block sign-up.
 *
 * @param user - The newly created user.
 */
export async function sendWelcomeEmail(user: { readonly email: string; readonly name: string }): Promise<void> {
	const result = await send(user.email, 'Welcome to Templr', `Hi ${user.name}, welcome to Templr!`);
	if (!result.ok) console.error('[auth] Failed to send welcome email:', result.error.code, result.error.issues);
}

async function send(to: string, subject: string, text: string): Promise<MailingResult<SentEmail>> {
	const created = getMailer();
	if (!created.ok) return created;
	return await created.data.send({ subject, text, to });
}
