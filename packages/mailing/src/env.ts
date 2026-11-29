/**
 * Reads the mailer configuration from environment variables.
 *
 * | Variable | Provider | Description |
 * | --- | --- | --- |
 * | `MAILING_PROVIDER` | all | `smtp`, `resend` or `mailgun` |
 * | `MAILING_FROM` | all | Default sender, e.g. `Templr <no-reply@example.com>` |
 * | `MAILING_REPLY_TO` | all | Default reply-to address (optional) |
 * | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | smtp | Server settings |
 * | `RESEND_API_KEY` | resend | API key |
 * | `MAILGUN_API_KEY`, `MAILGUN_DOMAIN`, `MAILGUN_REGION` | mailgun | API key, sending domain and `us`/`eu` region |
 *
 * Empty values count as unset.
 *
 * @module
 */

import { z } from 'zod';
import { failure, fromZodError, success } from './errors';
import type { MailerConfig, MailingEnvironment, MailingResult, ProviderConfig } from './types';

/** An optional variable; empty strings become `undefined`. */
const optional = z
	.string()
	.optional()
	.transform(value => value?.trim() || undefined);

const envSchema = z.object({
	MAILGUN_API_KEY: optional,
	MAILGUN_DOMAIN: optional,
	MAILGUN_REGION: optional.pipe(z.enum(['us', 'eu'], { error: 'MAILGUN_REGION must be "us" or "eu".' }).optional()),
	MAILING_FROM: optional,
	MAILING_PROVIDER: optional.pipe(z.enum(['smtp', 'resend', 'mailgun'], { error: 'MAILING_PROVIDER must be "smtp", "resend" or "mailgun".' })),
	MAILING_REPLY_TO: optional,
	RESEND_API_KEY: optional,
	SMTP_HOST: optional,
	SMTP_PASSWORD: optional,
	SMTP_PORT: optional.pipe(z.string().regex(/^\d+$/, { error: 'SMTP_PORT must be a number.' }).transform(Number).optional()),
	SMTP_SECURE: optional.pipe(
		z
			.enum(['true', 'false'], { error: 'SMTP_SECURE must be "true" or "false".' })
			.transform(value => value === 'true')
			.optional()
	),
	SMTP_USER: optional,
});

type ParsedEnv = z.output<typeof envSchema>;

/**
 * Builds the mailer configuration from environment variables. Required
 * provider settings are validated later by `Mailer.create`.
 *
 * @param env - The variables to read, usually `process.env`.
 * @returns The configuration, or an `invalid_configuration` error.
 */
export function configFromEnv(env: MailingEnvironment): MailingResult<MailerConfig> {
	const parsed = envSchema.safeParse(env);
	if (!parsed.success) return failure(fromZodError('invalid_configuration', 'Invalid mailing environment.', parsed.error));

	const { MAILING_FROM, MAILING_REPLY_TO } = parsed.data;
	return success({ defaults: { from: MAILING_FROM, replyTo: MAILING_REPLY_TO }, transport: transportOf(parsed.data) });
}

function transportOf(env: ParsedEnv): ProviderConfig {
	switch (env.MAILING_PROVIDER) {
		case 'smtp':
			return { host: env.SMTP_HOST ?? '', password: env.SMTP_PASSWORD, port: env.SMTP_PORT, provider: 'smtp', secure: env.SMTP_SECURE, user: env.SMTP_USER };
		case 'resend':
			return { apiKey: env.RESEND_API_KEY ?? '', provider: 'resend' };
		case 'mailgun':
			return { apiKey: env.MAILGUN_API_KEY ?? '', domain: env.MAILGUN_DOMAIN ?? '', provider: 'mailgun', region: env.MAILGUN_REGION };
	}
}
