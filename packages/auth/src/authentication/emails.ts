/**
 * Transactional emails sent by the auth flows, delivered with `@templr/mailing`.
 * Each one is rendered from its platform template (`@templr/platform-templates`);
 * while no template is stored for its key, the plain-text email is sent instead.
 *
 * @module
 */

import { logger } from '@templr/logging';
import { Mailer, type MailingResult, type SentEmail } from '@templr/mailing';
import { type PlatformEmail, type PlatformTemplateKey, type PlatformTemplateValues, platformTemplates } from '@templr/platform-templates';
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

const OTP_TEMPLATES: Readonly<Record<OtpPurpose, PlatformTemplateKey & `auth.otp.${OtpPurpose}`>> = {
	'change-email': 'auth.otp.change-email',
	'email-verification': 'auth.otp.email-verification',
	'forget-password': 'auth.otp.forget-password',
	'sign-in': 'auth.otp.sign-in',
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
	const fallback = { subject: OTP_SUBJECTS[purpose], text: `Your Templr code is ${otp}. It expires in 5 minutes.` };
	const result = await send(email, await compose(OTP_TEMPLATES[purpose], { code: otp }, fallback));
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
	const fallback = { subject: 'Welcome to Templr', text: `Hi ${user.name}, welcome to Templr!` };
	const result = await send(user.email, await compose('auth.welcome', { name: user.name }, fallback));
	if (!result.ok) log.error({ code: result.error.code, issues: result.error.issues }, 'Failed to send welcome email');
}

/**
 * Tells the user their account was signed in. Failures are logged and never block the sign-in.
 *
 * @param user - The user who signed in.
 * @param details - When and from where.
 */
export async function sendSignInNotificationEmail(user: { readonly email: string; readonly name: string }, details: SignInDetails): Promise<void> {
	const values = { device: details.userAgent ?? '', ip_address: details.ipAddress ?? '', name: user.name, time: details.at.toUTCString() };
	const fallback = { subject: 'New sign-in to your Templr account', text: signInNotificationText(user.name, details) };
	const result = await send(user.email, await compose('auth.sign-in-notification', values, fallback));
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
	const values = { expires_at: details.expiresAt.toUTCString(), inviter_name: details.inviterName, role: details.role, url: details.url, workspace_name: details.workspaceName };
	const result = await send(email, await compose('auth.invitation', values, { subject: invitationSubject(details), text: invitationText(details) }));
	if (!result.ok) {
		log.error({ code: result.error.code, issues: result.error.issues }, 'Failed to send invitation email');
		throw new APIError('INTERNAL_SERVER_ERROR', { message: 'We could not send the invitation. Please try again.' });
	}
}

/** The plain-text email sent while no platform template is stored for a key. */
interface FallbackEmail {
	readonly subject: string;
	readonly text: string;
}

/**
 * Renders the platform template of a key, or returns the plain-text fallback
 * when it cannot be rendered. Only a missing template is expected; any other
 * failure is logged.
 */
async function compose<K extends PlatformTemplateKey>(key: K, values: PlatformTemplateValues<K>, fallback: FallbackEmail): Promise<PlatformEmail | FallbackEmail> {
	const rendered = await platformTemplates.render(key, values);
	if (rendered.ok) return rendered.data;
	if (rendered.error.code !== 'not_found') log.error({ code: rendered.error.code, issues: rendered.error.issues, key }, 'Failed to render platform template; sending plain text');
	return fallback;
}

async function send(to: string, email: PlatformEmail | FallbackEmail): Promise<MailingResult<SentEmail>> {
	const created = getMailer();
	if (!created.ok) return created;
	return await created.data.send({ ...email, to });
}
