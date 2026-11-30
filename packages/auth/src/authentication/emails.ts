/**
 * Transactional emails sent by the auth flows, delivered with `@templr/mailing`.
 *
 * @module
 */

import { logger } from '@templr/logging';
import { Mailer, type MailingResult, type SentEmail } from '@templr/mailing';
import { APIError } from 'better-auth/api';
import { type InvitationDetails, invitationSubject, invitationText } from '../authorization/invitation';
import { type SignInDetails, signInNotificationText } from './sign-in-notification';

const log = logger.child({ module: 'auth' });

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
		log.error({ code: result.error.code, issues: result.error.issues }, 'Failed to send OTP email');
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
	if (!result.ok) log.error({ code: result.error.code, issues: result.error.issues }, 'Failed to send welcome email');
}

/**
 * Tells the user their account was signed in. Failures are logged and never block the sign-in.
 *
 * @param user - The user who signed in.
 * @param details - When and from where.
 */
export async function sendSignInNotificationEmail(user: { readonly email: string; readonly name: string }, details: SignInDetails): Promise<void> {
	const result = await send(user.email, 'New sign-in to your Templr account', signInNotificationText(user.name, details));
	if (!result.ok) log.error({ code: result.error.code, issues: result.error.issues }, 'Failed to send sign-in notification email');
}

/**
 * Sends a workspace invitation. Throws an `APIError` when delivery fails so the
 * inviter learns the invitation did not go out.
 *
 * @param email - The invited address.
 * @param details - Who invited them, to which workspace, with which role, and the link.
 */
export async function sendInvitationEmail(email: string, details: InvitationDetails): Promise<void> {
	const result = await send(email, invitationSubject(details), invitationText(details));
	if (!result.ok) {
		log.error({ code: result.error.code, issues: result.error.issues }, 'Failed to send invitation email');
		throw new APIError('INTERNAL_SERVER_ERROR', { message: 'We could not send the invitation. Please try again.' });
	}
}

async function send(to: string, subject: string, text: string): Promise<MailingResult<SentEmail>> {
	const created = getMailer();
	if (!created.ok) return created;
	return await created.data.send({ subject, text, to });
}
