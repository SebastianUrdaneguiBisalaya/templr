/**
 * `@templr/mailing`: the internal, fully typed email service of Templr
 * (sign-in codes, invitations, notifications), validated with Zod.
 *
 * The provider is selected with `MAILING_PROVIDER`: `smtp` (any SMTP server),
 * `resend` or `mailgun`. Supports a default sender, CC, BCC, reply-to,
 * attachments (including `cid:` embedded images), HTML and text bodies, custom
 * headers and priority. Every error is returned as a {@link MailingResult};
 * nothing is thrown.
 *
 * @example
 * ```ts
 * import { Mailer } from '@templr/mailing';
 *
 * const created = Mailer.fromEnv(); // MAILING_PROVIDER, MAILING_FROM, provider variables
 * if (!created.ok) return console.error(created.error.issues);
 *
 * const result = await created.data.send({
 * 	to: { email: 'jane@example.com', name: 'Jane Doe' },
 * 	subject: 'You were invited to a workspace',
 * 	html: '<p>Hello Jane!</p>',
 * 	text: 'Hello Jane!',
 * });
 *
 * if (!result.ok) console.error(result.error.code, result.error.issues);
 * ```
 *
 * @packageDocumentation
 */

export { configFromEnv } from './env';
export { MailingError, type MailingErrorCode, type MailingErrorOptions } from './errors';
export { Mailer } from './mailer';
export type {
	Address,
	AddressList,
	Attachment,
	AttachmentContent,
	EmailMessage,
	EmailPriority,
	Mailbox,
	MailerConfig,
	MailerDefaults,
	MailgunConfig,
	MailingEnvironment,
	MailingFailure,
	MailingResult,
	MailingSuccess,
	MailProvider,
	OutgoingEmail,
	ParsedAttachment,
	ProviderConfig,
	ProviderName,
	ResendConfig,
	SentEmail,
	SmtpConfig,
} from './types';
