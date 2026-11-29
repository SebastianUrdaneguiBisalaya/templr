/**
 * Public types of the `@templr/mailing` package. Input types are inferred from
 * the Zod schemas, so the types and the runtime validation never drift apart.
 *
 * @module
 */

import type { z } from 'zod';
import type { MailingError } from './errors';
import type {
	addressListSchema,
	addressSchema,
	attachmentContentSchema,
	attachmentSchema,
	emailSchema,
	mailboxSchema,
	mailerConfigSchema,
	mailerDefaultsSchema,
	mailgunConfigSchema,
	prioritySchema,
	providerConfigSchema,
	resendConfigSchema,
	smtpConfigSchema,
} from './schemas';

/* -------------------------------------------------------------------------- */
/*                                   Inputs                                   */
/* -------------------------------------------------------------------------- */

/**
 * A structured mailbox.
 *
 * @example
 * ```ts
 * const mailbox: Mailbox = { email: 'jane@example.com', name: 'Jane Doe' };
 * ```
 */
export type Mailbox = z.input<typeof mailboxSchema>;

/** A single address: a string (`'Jane <jane@example.com>'`) or a {@link Mailbox}. */
export type Address = z.input<typeof addressSchema>;

/** One address or a list of addresses. */
export type AddressList = z.input<typeof addressListSchema>;

/** Attachment data: a base64 string or bytes. */
export type AttachmentContent = z.input<typeof attachmentContentSchema>;

/** A file attached to an email. */
export type Attachment = z.input<typeof attachmentSchema>;

/** Importance hint for mail clients. */
export type EmailPriority = z.input<typeof prioritySchema>;

/** An email accepted by `Mailer.send`. */
export type EmailMessage = z.input<typeof emailSchema>;

/** Values applied to every email. */
export type MailerDefaults = z.input<typeof mailerDefaultsSchema>;

/** SMTP server settings. */
export type SmtpConfig = z.input<typeof smtpConfigSchema>;

/** Resend API settings. */
export type ResendConfig = z.input<typeof resendConfigSchema>;

/** Mailgun API settings. */
export type MailgunConfig = z.input<typeof mailgunConfigSchema>;

/** The provider that delivers the emails and its settings. */
export type ProviderConfig = z.input<typeof providerConfigSchema>;

/** A supported provider. */
export type ProviderName = ProviderConfig['provider'];

/** Options for `Mailer.create`. */
export type MailerConfig = z.input<typeof mailerConfigSchema>;

/* -------------------------------------------------------------------------- */
/*                                  Delivery                                  */
/* -------------------------------------------------------------------------- */

/** A validated attachment, with its data as bytes. */
export type ParsedAttachment = z.output<typeof attachmentSchema>;

/**
 * A validated email with the mailer defaults applied, ready for a provider.
 * Addresses are RFC 5322 strings.
 */
export interface OutgoingEmail {
	readonly attachments: readonly ParsedAttachment[];
	readonly bcc: readonly string[];
	readonly cc: readonly string[];
	readonly from: string;
	readonly headers: Readonly<Record<string, string>>;
	readonly html?: string;
	readonly replyTo: readonly string[];
	readonly subject: string;
	readonly text?: string;
	readonly to: readonly string[];
}

/** Delivers {@link OutgoingEmail}s through one provider. Implementations never throw. */
export interface MailProvider {
	/** The provider name, reported in errors. */
	readonly name: ProviderName;
	/** Sends one email. */
	send(email: OutgoingEmail): Promise<MailingResult<SentEmail>>;
}

/* -------------------------------------------------------------------------- */
/*                                   Results                                  */
/* -------------------------------------------------------------------------- */

/** A successful operation carrying its data. */
export interface MailingSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link MailingError}. */
export interface MailingFailure {
	readonly data?: undefined;
	readonly error: MailingError;
	readonly ok: false;
}

/**
 * The outcome of every mailing operation. Errors are always returned, never
 * thrown, so callers must check `ok` before reading `data`.
 *
 * @example
 * ```ts
 * const result = await mailer.send(email);
 * if (!result.ok) {
 * 	console.error(result.error.code, result.error.issues);
 * 	return;
 * }
 * console.log('Sent', result.data.id);
 * ```
 */
export type MailingResult<T> = MailingSuccess<T> | MailingFailure;

/** A reference to an email accepted by the provider. */
export interface SentEmail {
	/** The id the provider assigned to the email. */
	readonly id: string;
}

/** Environment variables read by `Mailer.fromEnv`. */
export interface MailingEnvironment {
	/** Any variable; unknown ones are ignored. Allows passing `process.env` directly. */
	readonly [name: string]: string | undefined;
}
