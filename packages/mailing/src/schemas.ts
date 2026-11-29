/**
 * Zod schemas that validate every input accepted by the {@link Mailer}.
 * The public types in `types.ts` are inferred from these schemas.
 *
 * @module
 */

import { z } from 'zod';

/** Maximum number of `to` recipients per email. */
const MAX_RECIPIENTS = 50;

/** Maximum combined size of the attachments of one email, in bytes (25 MB, the lowest limit of the supported providers). */
const MAX_ATTACHMENTS_BYTES = 25 * 1024 * 1024;

/** Header values and display names must not contain line breaks (header injection). */
const NO_LINE_BREAKS = /^[^\r\n]*$/;

/** Matches `Display Name <local@domain.tld>`, capturing the name and the address. */
const FORMATTED_ADDRESS = /^(.*?)\s*<([^<>]+)>$/;

/* -------------------------------------------------------------------------- */
/*                                  Addresses                                 */
/* -------------------------------------------------------------------------- */

/** A structured mailbox: an email address with an optional display name. */
export const mailboxSchema = z.object({
	/** The email address, e.g. `jane@example.com`. */
	email: z.email({ error: 'Invalid email address.' }),
	/** Optional display name shown by mail clients, e.g. `Jane Doe`. */
	name: z.string().trim().regex(NO_LINE_BREAKS, { error: 'Display names must not contain line breaks.' }).optional(),
});

/**
 * A single address: `'jane@example.com'`, `'Jane Doe <jane@example.com>'` or
 * `{ email: 'jane@example.com', name: 'Jane Doe' }`. Parsed into an RFC 5322 string.
 */
export const addressSchema = z
	.union([z.string().trim().transform(parseAddressString), mailboxSchema])
	.pipe(mailboxSchema)
	.transform(formatAddress);

/** One address or a list of addresses. Parsed into a list of RFC 5322 strings. */
export const addressListSchema = z.union([addressSchema, z.array(addressSchema).readonly()]).transform(toList);

/** The primary recipients: between 1 and 50 addresses. */
const recipientsSchema = addressListSchema
	.refine(list => list.length > 0, { error: 'At least one recipient is required.' })
	.refine(list => list.length <= MAX_RECIPIENTS, { error: `At most ${MAX_RECIPIENTS} recipients are allowed.` });

/* -------------------------------------------------------------------------- */
/*                                  Metadata                                  */
/* -------------------------------------------------------------------------- */

/** Custom headers, keyed by header name. */
export const headersSchema = z.record(z.string().regex(/^[!-9;-~]+$/, { error: 'Invalid header name.' }), z.string().regex(NO_LINE_BREAKS, { error: 'Header values must not contain line breaks.' }));

/**
 * Importance hint for mail clients, sent as the `X-Priority`, `X-MSMail-Priority`
 * and `Importance` headers.
 */
export const prioritySchema = z.enum(['high', 'normal', 'low']);

/* -------------------------------------------------------------------------- */
/*                                 Attachments                                */
/* -------------------------------------------------------------------------- */

/** Raw attachment data: a **base64 encoded** string or bytes. Parsed into bytes. */
export const attachmentContentSchema = z
	.union([z.base64({ error: 'String attachment content must be base64 encoded.' }).min(1), z.instanceof(Uint8Array), z.instanceof(ArrayBuffer)])
	.transform(toBytes);

/** A file attached to an email. */
export const attachmentSchema = z.object({
	/**
	 * Content ID used to embed the attachment in the HTML body.
	 * Reference it with the `cid:` prefix, e.g. `<img src="cid:logo">`.
	 */
	contentId: z.string().trim().min(1).optional(),
	/** MIME type, e.g. `application/pdf`. Derived from the filename when omitted. */
	contentType: z.string().trim().min(1).optional(),
	/** The attachment data. */
	content: attachmentContentSchema,
	/** File name shown to the recipient, including its extension. */
	filename: z.string().trim().min(1, { error: 'Attachments need a filename.' }),
});

/** The attachments of one email, at most 25 MB in total. */
const attachmentsSchema = z
	.array(attachmentSchema)
	.readonly()
	.refine(attachments => attachments.reduce((total, { content }) => total + content.byteLength, 0) <= MAX_ATTACHMENTS_BYTES, { error: 'Attachments must not exceed 25 MB in total.' });

/* -------------------------------------------------------------------------- */
/*                                   Emails                                   */
/* -------------------------------------------------------------------------- */

const subjectSchema = z.string().trim().min(1, { error: 'The subject must not be empty.' }).regex(NO_LINE_BREAKS, { error: 'The subject must not contain line breaks.' });

/** An email accepted by `Mailer.send`. It needs an `html` or a `text` body, or both. */
export const emailSchema = z
	.object({
		/** Files attached to the email (max 25 MB in total). */
		attachments: attachmentsSchema.optional(),
		/** Blind carbon copy recipients, hidden from every other recipient. */
		bcc: addressListSchema.optional(),
		/** Carbon copy recipients, visible to every recipient. */
		cc: addressListSchema.optional(),
		/** The sender. Falls back to the mailer's default sender when omitted. */
		from: addressSchema.optional(),
		/** Custom headers. They override default and priority headers with the same name. */
		headers: headersSchema.optional(),
		/** The HTML version of the message. */
		html: z.string().min(1).optional(),
		/** Importance hint for mail clients. */
		priority: prioritySchema.optional(),
		/** Where replies are sent. Falls back to the mailer's default reply-to when omitted. */
		replyTo: addressListSchema.optional(),
		/** The subject line. */
		subject: subjectSchema,
		/** The plain-text version of the message, shown by clients that do not render HTML. */
		text: z.string().min(1).optional(),
		/** Primary recipients (between 1 and 50). */
		to: recipientsSchema,
	})
	.refine(email => email.html !== undefined || email.text !== undefined, { error: 'The email needs an "html" or "text" body.', path: ['html'] });

/* -------------------------------------------------------------------------- */
/*                                Configuration                               */
/* -------------------------------------------------------------------------- */

/** Values applied to every email unless the email overrides them. */
export const mailerDefaultsSchema = z.object({
	/** Default sender, e.g. `'Templr <no-reply@example.com>'`. */
	from: addressSchema.optional(),
	/** Headers added to every email. */
	headers: headersSchema.optional(),
	/** Default reply-to addresses. */
	replyTo: addressListSchema.optional(),
});

const requiredString = (name: string) =>
	z
		.string({ error: `${name} is required.` })
		.trim()
		.min(1, { error: `${name} is required.` });

/** SMTP server settings. Works with any provider that offers SMTP. */
export const smtpConfigSchema = z.object({
	/** Password or API key used to authenticate. */
	password: z.string().min(1).optional(),
	/** Server host, e.g. `smtp.example.com`. */
	host: requiredString('The SMTP host'),
	/** Server port: usually 587 (STARTTLS) or 465 (TLS). */
	port: z.number().int().min(1).max(65_535).default(587),
	provider: z.literal('smtp'),
	/** Uses TLS from the start (port 465). With `false`, STARTTLS is used when the server supports it. */
	secure: z.boolean().default(false),
	/** User name used to authenticate. */
	user: z.string().trim().min(1).optional(),
});

/** Resend API settings. */
export const resendConfigSchema = z.object({
	/** The Resend API key (`re_...`). */
	apiKey: requiredString('The Resend API key'),
	provider: z.literal('resend'),
});

/** Mailgun API settings. */
export const mailgunConfigSchema = z.object({
	/** The Mailgun private API key. */
	apiKey: requiredString('The Mailgun API key'),
	/** The sending domain, e.g. `mg.example.com`. */
	domain: requiredString('The Mailgun domain'),
	provider: z.literal('mailgun'),
	/** The region of the Mailgun account. */
	region: z.enum(['us', 'eu']).default('us'),
});

/** The provider that delivers the emails and its settings. */
export const providerConfigSchema = z.discriminatedUnion('provider', [smtpConfigSchema, resendConfigSchema, mailgunConfigSchema]);

/** Options for `Mailer.create`. */
export const mailerConfigSchema = z.object({
	/** Values applied to every email. */
	defaults: mailerDefaultsSchema.optional(),
	/** The provider and its settings. */
	transport: providerConfigSchema,
});

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

/** Splits `Name <email>` strings; anything else is treated as a bare address. */
function parseAddressString(value: string): z.input<typeof mailboxSchema> {
	const match = FORMATTED_ADDRESS.exec(value);
	if (!match) return { email: value };

	const [, rawName = '', email = ''] = match;
	const name = rawName
		.replace(/^"(.*)"$/, '$1')
		.replaceAll('\\"', '"')
		.replaceAll('\\\\', '\\');
	return name ? { email: email.trim(), name } : { email: email.trim() };
}

/** Formats a mailbox as `"Name" <email>`, quoting and escaping the display name. */
function formatAddress({ email, name }: z.output<typeof mailboxSchema>): string {
	if (!name) return email;
	return `"${name.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}" <${email}>`;
}

function toList(value: string | readonly string[]): readonly string[] {
	return typeof value === 'string' ? [value] : value;
}

function toBytes(content: string | Uint8Array | ArrayBuffer): Uint8Array {
	if (typeof content === 'string') return Uint8Array.from(Buffer.from(content, 'base64'));
	return content instanceof Uint8Array ? content : new Uint8Array(content);
}
