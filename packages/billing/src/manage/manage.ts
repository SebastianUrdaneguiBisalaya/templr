/**
 * Billing wired to the app's database and to Mercado Pago, created from the
 * environment. Returns `null` when Mercado Pago is not configured.
 *
 * @module
 */

import { createMercadoPago, type MercadoPago } from '@templr/mercadopago';
import { type BillingConfig, type BillingEnvironment, billingConfigFromEnv } from '../config/env';
import { BillingError, type BillingResult, failure, success } from '../errors';
import { databaseBillingRepository } from './repository';
import { type BillingService, billingService } from './service';

/** Billing of the instance: the operations, the Mercado Pago client (for webhooks) and the public key (for the browser). */
export interface Billing {
	readonly config: BillingConfig;
	readonly mercadoPago: MercadoPago;
	readonly service: BillingService;
}

/**
 * Creates the billing of the instance from the environment: `null` when
 * billing is not configured, `invalid_configuration` when it is misconfigured.
 *
 * @param source - The environment, `process.env` by default.
 */
export function createBilling(source: BillingEnvironment = process.env): BillingResult<Billing | null> {
	const config = billingConfigFromEnv(source);
	if (!config.ok) return config;
	if (!config.data) return success(null);

	const mercadoPago = createMercadoPago({ accessToken: config.data.accessToken, webhookSecret: config.data.webhookSecret });
	if (!mercadoPago.ok) return failure(new BillingError('invalid_configuration', mercadoPago.error.message, { cause: mercadoPago.error, issues: mercadoPago.error.issues }));

	return success({
		config: config.data,
		mercadoPago: mercadoPago.data,
		service: billingService({ mercadoPago: mercadoPago.data, now: () => new Date(), repository: databaseBillingRepository }),
	});
}
