/**
 * The SMTP provider, backed by [Nodemailer](https://nodemailer.com). Works with
 * any service that offers SMTP.
 *
 * @module
 */

import { createTransport } from 'nodemailer';
import type { z } from 'zod';
import { success } from '../errors';
import type { smtpConfigSchema } from '../schemas';
import type { MailingResult, MailProvider, OutgoingEmail, SentEmail } from '../types';
import { unexpectedFailure } from './shared';

type SmtpSettings = z.output<typeof smtpConfigSchema>;

/** An email in the shape Nodemailer's `sendMail` accepts. */
export interface SmtpMessage {
	readonly attachments: readonly { readonly cid?: string; readonly content: Buffer; readonly contentType?: string; readonly filename: string }[];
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

/** The part of a Nodemailer transport the provider uses; lets tests replace the server. */
export interface SmtpTransport {
	sendMail(message: SmtpMessage): Promise<{ readonly messageId: string }>;
}

/** Nodemailer error codes caused by rejected credentials. */
const AUTH_ERROR_CODES = new Set(['EAUTH', 'ENOAUTH', 'EOAUTH2']);

/**
 * Creates the SMTP provider.
 *
 * @param config - The validated SMTP settings.
 * @param transport - The transport. Defaults to a Nodemailer SMTP transport.
 */
export function createSmtpProvider(config: SmtpSettings, transport: SmtpTransport = createNodemailerTransport(config)): MailProvider {
	return {
		name: 'smtp',
		async send(email: OutgoingEmail): Promise<MailingResult<SentEmail>> {
			try {
				const info = await transport.sendMail(toSmtpMessage(email));
				return success({ id: info.messageId });
			} catch (thrown) {
				const error = thrown instanceof Error ? thrown : new Error('Unexpected mailing failure.', { cause: thrown });
				const code = 'code' in error && typeof error.code === 'string' && AUTH_ERROR_CODES.has(error.code) ? 'unauthorized' : 'transport_error';
				return unexpectedFailure('smtp', error, code);
			}
		},
	};
}

/** Maps an {@link OutgoingEmail} to a Nodemailer message. */
export function toSmtpMessage(email: OutgoingEmail): SmtpMessage {
	return {
		attachments: email.attachments.map(attachment => ({
			content: Buffer.from(attachment.content),
			filename: attachment.filename,
			...(attachment.contentId ? { cid: attachment.contentId } : {}),
			...(attachment.contentType ? { contentType: attachment.contentType } : {}),
		})),
		bcc: email.bcc,
		cc: email.cc,
		from: email.from,
		headers: email.headers,
		...(email.html !== undefined ? { html: email.html } : {}),
		replyTo: email.replyTo,
		subject: email.subject,
		...(email.text !== undefined ? { text: email.text } : {}),
		to: email.to,
	};
}

function createNodemailerTransport(config: SmtpSettings): SmtpTransport {
	const transporter = createTransport({
		host: config.host,
		port: config.port,
		secure: config.secure,
		...(config.user ? { auth: { pass: config.password, user: config.user } } : {}),
	});
	return {
		sendMail: async message =>
			await transporter.sendMail({
				...message,
				attachments: [...message.attachments],
				bcc: [...message.bcc],
				cc: [...message.cc],
				headers: { ...message.headers },
				replyTo: [...message.replyTo],
				to: [...message.to],
			}),
	};
}
