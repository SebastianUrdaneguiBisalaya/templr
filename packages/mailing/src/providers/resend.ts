/**
 * The [Resend](https://resend.com) provider.
 *
 * @module
 */

import { type CreateEmailOptions, Resend } from 'resend';
import type { z } from 'zod';
import { failure, MailingError, success } from '../errors';
import type { resendConfigSchema } from '../schemas';
import type { MailingResult, MailProvider, OutgoingEmail, SentEmail } from '../types';
import { codeOfStatus, unexpectedFailure } from './shared';

/** The part of the Resend SDK the provider uses; lets tests replace the client. */
export interface ResendClient {
	readonly emails: Pick<Resend['emails'], 'send'>;
}

/**
 * Creates the Resend provider.
 *
 * @param config - The validated Resend settings.
 * @param client - The Resend client. Defaults to the official SDK.
 */
export function createResendProvider(config: z.output<typeof resendConfigSchema>, client: ResendClient = new Resend(config.apiKey)): MailProvider {
	return {
		name: 'resend',
		async send(email: OutgoingEmail): Promise<MailingResult<SentEmail>> {
			try {
				const { data, error } = await client.emails.send(toResendEmail(email));
				if (error) {
					const code = error.name.endsWith('quota_exceeded') ? 'quota_exceeded' : codeOfStatus(error.statusCode);
					return failure(new MailingError(code, error.message, { cause: new Error(error.message), provider: 'resend', statusCode: error.statusCode }));
				}
				return success({ id: data.id });
			} catch (thrown) {
				return unexpectedFailure('resend', thrown instanceof Error ? thrown : new Error('Unexpected mailing failure.', { cause: thrown }));
			}
		},
	};
}

/** Maps an {@link OutgoingEmail} to the Resend payload. */
export function toResendEmail(email: OutgoingEmail): CreateEmailOptions {
	const base = {
		from: email.from,
		subject: email.subject,
		to: [...email.to],
		...(email.cc.length > 0 ? { cc: [...email.cc] } : {}),
		...(email.bcc.length > 0 ? { bcc: [...email.bcc] } : {}),
		...(email.replyTo.length > 0 ? { replyTo: [...email.replyTo] } : {}),
		...(Object.keys(email.headers).length > 0 ? { headers: { ...email.headers } } : {}),
		...(email.attachments.length > 0
			? {
					attachments: email.attachments.map(attachment => ({
						content: Buffer.from(attachment.content),
						filename: attachment.filename,
						...(attachment.contentType ? { contentType: attachment.contentType } : {}),
						...(attachment.contentId ? { contentId: attachment.contentId } : {}),
					})),
				}
			: {}),
	};

	if (email.html !== undefined) return { ...base, html: email.html, ...(email.text ? { text: email.text } : {}) };
	return { ...base, text: email.text ?? '' };
}
