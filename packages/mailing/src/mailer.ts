/**
 * The provider-agnostic email service.
 *
 * @module
 */

import type { z } from 'zod';
import { configFromEnv } from './env';
import { failure, fromZodError, MailingError, success } from './errors';
import { createProvider } from './providers';
import { emailSchema, mailerConfigSchema, mailerDefaultsSchema } from './schemas';
import type { EmailMessage, EmailPriority, MailerConfig, MailerDefaults, MailingEnvironment, MailingResult, MailProvider, OutgoingEmail, SentEmail } from './types';

type ParsedDefaults = z.output<typeof mailerDefaultsSchema>;

/** Headers emitted for each {@link EmailPriority}. */
const PRIORITY_HEADERS: Readonly<Record<EmailPriority, Readonly<Record<string, string>>>> = {
	high: { Importance: 'high', 'X-MSMail-Priority': 'High', 'X-Priority': '1' },
	low: { Importance: 'low', 'X-MSMail-Priority': 'Low', 'X-Priority': '5' },
	normal: { Importance: 'normal', 'X-MSMail-Priority': 'Normal', 'X-Priority': '3' },
};

/**
 * Sends emails through the configured provider (SMTP, Resend or Mailgun).
 * Every input is validated with Zod and every failure (invalid input,
 * configuration, provider or network errors) is returned as a
 * {@link MailingResult}; no method ever throws.
 *
 * @example
 * ```ts
 * const created = Mailer.create({
 * 	defaults: { from: { email: 'no-reply@example.com', name: 'Templr' } },
 * 	transport: { provider: 'smtp', host: 'smtp.example.com', user: 'apikey', password: '...' },
 * });
 * if (!created.ok) throw created.error;
 *
 * const result = await created.data.send({ to: 'jane@example.com', subject: 'Hi', text: 'Hello!' });
 * ```
 */
export class Mailer {
	readonly #defaults: ParsedDefaults;
	readonly #provider: MailProvider;

	private constructor(provider: MailProvider, defaults: ParsedDefaults) {
		this.#provider = provider;
		this.#defaults = defaults;
	}

	/**
	 * Creates a mailer from an explicit configuration.
	 *
	 * @param config - The provider settings and the defaults applied to every email.
	 * @returns The mailer, or an `invalid_configuration` error.
	 */
	static create(config: MailerConfig): MailingResult<Mailer> {
		const parsed = mailerConfigSchema.safeParse(config);
		if (!parsed.success) return failure(fromZodError('invalid_configuration', 'Invalid mailer configuration.', parsed.error));

		try {
			return success(new Mailer(createProvider(parsed.data.transport), parsed.data.defaults ?? {}));
		} catch (thrown) {
			const cause = thrown instanceof Error ? thrown : new Error('Unexpected mailing failure.', { cause: thrown });
			return failure(new MailingError('invalid_configuration', cause.message, { cause, provider: parsed.data.transport.provider }));
		}
	}

	/**
	 * Creates a mailer from environment variables (`MAILING_PROVIDER`,
	 * `MAILING_FROM`, `MAILING_REPLY_TO` and the provider's own variables).
	 *
	 * @param env - The variables to read. Defaults to `process.env`.
	 * @returns The mailer, or an `invalid_configuration` error.
	 */
	static fromEnv(env: MailingEnvironment = process.env): MailingResult<Mailer> {
		const config = configFromEnv(env);
		return config.ok ? Mailer.create(config.data) : config;
	}

	/**
	 * Creates a mailer around an existing provider, e.g. a fake one in tests.
	 *
	 * @param provider - The provider that delivers the emails.
	 * @param defaults - Values applied to every email.
	 * @returns The mailer, or an `invalid_configuration` error.
	 */
	static withProvider(provider: MailProvider, defaults: MailerDefaults = {}): MailingResult<Mailer> {
		const parsed = mailerDefaultsSchema.safeParse(defaults);
		if (!parsed.success) return failure(fromZodError('invalid_configuration', 'Invalid mailer defaults.', parsed.error));
		return success(new Mailer(provider, parsed.data));
	}

	/** The name of the provider that delivers the emails. */
	get provider(): MailProvider['name'] {
		return this.#provider.name;
	}

	/**
	 * Sends a single email.
	 *
	 * @param email - The email to send. Its `from` and `replyTo` fall back to the defaults.
	 * @returns The provider's email id, or a {@link MailingError}.
	 */
	async send(email: EmailMessage): Promise<MailingResult<SentEmail>> {
		const parsed = emailSchema.safeParse(email);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid email.', parsed.error));

		const from = parsed.data.from ?? this.#defaults.from;
		if (!from) {
			return failure(new MailingError('validation_error', 'Invalid email.', { issues: ['from: Set a sender on the email or in the mailer defaults.'] }));
		}

		const { attachments = [], bcc = [], cc = [], headers = {}, html, priority, subject, text, to } = parsed.data;
		const outgoing: OutgoingEmail = {
			attachments,
			bcc,
			cc,
			from,
			headers: { ...(priority ? PRIORITY_HEADERS[priority] : {}), ...this.#defaults.headers, ...headers },
			replyTo: parsed.data.replyTo ?? this.#defaults.replyTo ?? [],
			subject,
			to,
			...(html !== undefined ? { html } : {}),
			...(text !== undefined ? { text } : {}),
		};

		return await this.#provider.send(outgoing);
	}
}
