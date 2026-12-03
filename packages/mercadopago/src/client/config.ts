/**
 * Configuration of the Mercado Pago client.
 *
 * @module
 */

import { z } from 'zod';

/** The production API of Mercado Pago. Test credentials use the same URL. */
export const DEFAULT_BASE_URL = 'https://api.mercadopago.com';

/** Schema of {@link MercadoPagoConfig}. */
export const configSchema = z.object({
	/** The access token of the seller account (`APP_USR-...`; test credentials work too). Never logged. */
	accessToken: z.string().trim().min(1, 'The access token is required.'),
	/** The API base URL. Only change it to point at a mock server. */
	baseUrl: z.url().default(DEFAULT_BASE_URL),
	/** How old a webhook `ts` may be before the notification is rejected, in seconds. */
	signatureToleranceSeconds: z.int().nonnegative().default(300),
	/** How long to wait for Mercado Pago before failing with `timeout`, in milliseconds. */
	timeoutMs: z.int().positive().default(10_000),
	/** The secret key of the webhooks configured in "Your integrations". Required to handle webhooks. Never logged. */
	webhookSecret: z.string().trim().min(1).optional(),
});

/** The configuration accepted by `createMercadoPago`. */
export type MercadoPagoConfig = z.input<typeof configSchema>;

/** The configuration with its defaults applied. */
export type ResolvedConfig = z.output<typeof configSchema>;
