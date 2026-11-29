/**
 * The [Mailgun](https://www.mailgun.com) provider, using its HTTP API
 * (`POST /v3/{domain}/messages`) directly.
 *
 * @module
 */

import { z } from 'zod';
import { failure, MailingError, success } from '../errors';
import type { mailgunConfigSchema } from '../schemas';
import type { MailingResult, MailProvider, OutgoingEmail, SentEmail } from '../types';
import { codeOfStatus, unexpectedFailure } from './shared';

type MailgunSettings = z.output<typeof mailgunConfigSchema>;

/** API base URL of each Mailgun region. */
const API_BASE_URLS: Readonly<Record<MailgunSettings['region'], string>> = {
	eu: 'https://api.eu.mailgun.net',
	us: 'https://api.mailgun.net',
};

const sentSchema = z.object({ id: z.string().min(1) });
const errorSchema = z.object({ message: z.string() });

/** The `fetch` signature the provider needs; lets tests replace the network. */
export type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/**
 * Creates the Mailgun provider.
 *
 * @param config - The validated Mailgun settings.
 * @param fetcher - The `fetch` implementation. Defaults to the global one.
 */
export function createMailgunProvider(config: MailgunSettings, fetcher: Fetch = fetch): MailProvider {
	const url = `${API_BASE_URLS[config.region]}/v3/${encodeURIComponent(config.domain)}/messages`;
	const authorization = `Basic ${Buffer.from(`api:${config.apiKey}`).toString('base64')}`;

	return {
		name: 'mailgun',
		async send(email: OutgoingEmail): Promise<MailingResult<SentEmail>> {
			try {
				const response = await fetcher(url, { body: toMailgunForm(email), headers: { Authorization: authorization }, method: 'POST' });
				const body = await response.json().catch(() => null);

				if (!response.ok) {
					const parsed = errorSchema.safeParse(body);
					const message = parsed.success ? parsed.data.message : `Mailgun responded with status ${response.status}.`;
					return failure(new MailingError(codeOfStatus(response.status), message, { provider: 'mailgun', statusCode: response.status }));
				}

				const sent = sentSchema.safeParse(body);
				if (!sent.success) return failure(new MailingError('transport_error', 'Unexpected Mailgun response.', { cause: sent.error, provider: 'mailgun', statusCode: response.status }));
				return success({ id: sent.data.id });
			} catch (thrown) {
				return unexpectedFailure('mailgun', thrown instanceof Error ? thrown : new Error('Unexpected mailing failure.', { cause: thrown }));
			}
		},
	};
}

/** Maps an {@link OutgoingEmail} to the multipart form of the Mailgun messages API. */
export function toMailgunForm(email: OutgoingEmail): FormData {
	const form = new FormData();
	form.append('from', email.from);
	for (const address of email.to) form.append('to', address);
	for (const address of email.cc) form.append('cc', address);
	for (const address of email.bcc) form.append('bcc', address);
	form.append('subject', email.subject);
	if (email.html !== undefined) form.append('html', email.html);
	if (email.text !== undefined) form.append('text', email.text);
	if (email.replyTo.length > 0) form.append('h:Reply-To', email.replyTo.join(', '));
	for (const [name, value] of Object.entries(email.headers)) form.append(`h:${name}`, value);
	for (const attachment of email.attachments) {
		const file = new Blob([Buffer.from(attachment.content)], attachment.contentType ? { type: attachment.contentType } : {});
		// Inline files are referenced from the HTML as `cid:<filename>`, so the content ID is used as the filename.
		if (attachment.contentId) form.append('inline', file, attachment.contentId);
		else form.append('attachment', file, attachment.filename);
	}
	return form;
}
