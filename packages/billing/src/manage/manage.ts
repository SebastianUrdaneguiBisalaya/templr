/**
 * Billing wired to the app's database and to Mercado Pago, created from the
 * environment. Returns `null` when Mercado Pago is not configured.
 *
 * @module
 */

import { Mailer, type MailingResult } from '@templr/mailing';
import { createMercadoPago, type MercadoPago } from '@templr/mercadopago';
import { platformTemplates } from '@templr/platform-templates';
import { type BillingConfig, type BillingEnvironment, billingConfigFromEnv } from '../config/env';
import { BillingError, type BillingResult, failure, success } from '../errors';
import { type ReceiptOutbox, receiptOutbox } from '../receipts/outbox';
import { databaseReceiptRepository } from '../receipts/repository';
import { mailReceipts } from '../receipts/sender';
import { databaseTierRepository } from '../tiers/repository';
import { type TierService, tierService } from '../tiers/service';
import { databaseBillingRepository } from './repository';
import { type BillingService, billingService } from './service';

/** Billing of the instance: the operations, the Mercado Pago client (for webhooks), the public key (for the browser), the receipt outbox and the tiers. */
export interface Billing {
	readonly config: BillingConfig;
	readonly mercadoPago: MercadoPago;
	readonly receipts: ReceiptOutbox;
	readonly service: BillingService;
	readonly tiers: TierService;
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

	let mailer: MailingResult<Mailer> | undefined;
	// Created on the first receipt, so billing works without mailing until one is sent.
	const send = mailReceipts({ mailer: () => (mailer ??= Mailer.fromEnv(source)), templates: platformTemplates });

	return success({
		config: config.data,
		mercadoPago: mercadoPago.data,
		receipts: receiptOutbox({ now: () => new Date(), repository: databaseReceiptRepository, send }),
		service: billingService({ mercadoPago: mercadoPago.data, now: () => new Date(), repository: databaseBillingRepository }),
		tiers: tierService({ now: () => new Date(), repository: databaseTierRepository }),
	});
}
