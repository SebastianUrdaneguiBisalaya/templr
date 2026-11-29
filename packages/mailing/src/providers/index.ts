/**
 * Creates the provider selected by the configuration.
 *
 * @module
 */

import type { z } from 'zod';
import type { providerConfigSchema } from '../schemas';
import type { MailProvider } from '../types';
import { createMailgunProvider } from './mailgun';
import { createResendProvider } from './resend';
import { createSmtpProvider } from './smtp';

/**
 * Creates the provider for a validated configuration.
 *
 * @param config - The provider settings, already parsed by `providerConfigSchema`.
 */
export function createProvider(config: z.output<typeof providerConfigSchema>): MailProvider {
	switch (config.provider) {
		case 'smtp':
			return createSmtpProvider(config);
		case 'resend':
			return createResendProvider(config);
		case 'mailgun':
			return createMailgunProvider(config);
	}
}
