/**
 * Reads the Mercado Pago configuration from environment variables. Billing is
 * optional: with none of the variables set (e.g. a self-hosted instance),
 * billing does not exist.
 *
 * | Variable | Description |
 * | --- | --- |
 * | `MERCADOPAGO_ACCESS_TOKEN` | The seller's access token |
 * | `MERCADOPAGO_WEBHOOK_SECRET` | The webhook secret key from "Your integrations" |
 * | `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY` | The public key the browser uses to tokenize cards |
 * | `CRON_SECRET` | Optional. At least 16 characters; the scheduler that sends the pending receipts (Vercel Cron Jobs) authenticates with it. Without it, receipts are only sent right after their webhook |
 *
 * Empty values count as unset. Setting only some of the Mercado Pago
 * variables is an error.
 *
 * @module
 */

import { z } from 'zod';
import { type BillingResult, failure, fromZodError, success } from '../errors';

/** The Mercado Pago configuration of billing. */
export interface BillingConfig {
	readonly accessToken: string;
	/** The bearer token of the receipts schedule, or `null` when it is not set. */
	readonly cronSecret: string | null;
	/** Safe to send to the browser. */
	readonly publicKey: string;
	readonly webhookSecret: string;
}

/** The variables billing is read from. */
export type BillingEnvironment = Readonly<Record<string, string | undefined>>;

const variable = (name: string) =>
	z
		.string()
		.optional()
		.transform(value => value?.trim() || undefined)
		.pipe(z.string({ error: `${name} is required when billing is configured.` }));

/** The minimum length of `CRON_SECRET`. */
export const MIN_CRON_SECRET_LENGTH = 16;

const cronSecretSchema = z
	.string()
	.optional()
	.transform(value => value?.trim() || null)
	.pipe(
		z
			.string()
			.min(MIN_CRON_SECRET_LENGTH, { error: `CRON_SECRET must have at least ${MIN_CRON_SECRET_LENGTH} characters.` })
			.nullable()
	);

const envSchema = z.object({
	CRON_SECRET: cronSecretSchema,
	MERCADOPAGO_ACCESS_TOKEN: variable('MERCADOPAGO_ACCESS_TOKEN'),
	MERCADOPAGO_WEBHOOK_SECRET: variable('MERCADOPAGO_WEBHOOK_SECRET'),
	NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY: variable('NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY'),
});

/** The variables that turn billing on. */
const MERCADOPAGO_VARIABLES = ['MERCADOPAGO_ACCESS_TOKEN', 'MERCADOPAGO_WEBHOOK_SECRET', 'NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY'] as const;

/**
 * Reads the billing configuration: `null` when no variable is set (billing
 * disabled), an `invalid_configuration` error when only some are set.
 *
 * @param source - The environment, `process.env` by default.
 */
export function billingConfigFromEnv(source: BillingEnvironment = process.env): BillingResult<BillingConfig | null> {
	const anySet = MERCADOPAGO_VARIABLES.some(name => (source[name]?.trim() ?? '') !== '');
	if (!anySet) return success(null);

	const parsed = envSchema.safeParse(source);
	if (!parsed.success) return failure(fromZodError('invalid_configuration', 'Invalid Mercado Pago configuration.', parsed.error));
	return success({
		accessToken: parsed.data.MERCADOPAGO_ACCESS_TOKEN,
		cronSecret: parsed.data.CRON_SECRET,
		publicKey: parsed.data.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY,
		webhookSecret: parsed.data.MERCADOPAGO_WEBHOOK_SECRET,
	});
}
