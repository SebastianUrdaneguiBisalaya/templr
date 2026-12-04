/**
 * Creates a tier, or updates the one with the same key: its name, order and
 * quotas. A `null` quota is unlimited. Quotas apply at once to every
 * subscriber of the tier's plans. Reads the Mercado Pago and database
 * variables from the root `.env`.
 *
 * @example
 * ```sh
 * bun run --filter @templr/billing billing:upsert-tier '{"key":"pro","name":"Pro","position":0,"quotas":{"workspaces":3,"editorsPerWorkspace":5,"templatesPerWorkspace":100,"apiKeysPerWorkspace":10,"rendersPerMonth":50000,"rateLimitPerMinute":600,"storageBytes":2147483648,"auditRetentionDays":90}}'
 * ```
 *
 * @module
 */

import { createBilling } from '../manage/manage';

const [json] = process.argv.slice(2);
if (!json) {
	console.error(
		'Usage: billing:upsert-tier \'{"key":"pro","name":"Pro","position":0,"quotas":{"workspaces":3,"editorsPerWorkspace":5,"templatesPerWorkspace":100,"apiKeysPerWorkspace":10,"rendersPerMonth":50000,"rateLimitPerMinute":600,"storageBytes":2147483648,"auditRetentionDays":90}}\''
	);
	process.exit(1);
}

const billing = createBilling();
if (!billing.ok) {
	console.error(billing.error.message, billing.error.issues);
	process.exit(1);
}
if (!billing.data) {
	console.error('Mercado Pago is not configured: set MERCADOPAGO_ACCESS_TOKEN, MERCADOPAGO_WEBHOOK_SECRET and NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY.');
	process.exit(1);
}

const tier = await billing.data.tiers.upsert(JSON.parse(json));
if (!tier.ok) {
	console.error(tier.error.code, tier.error.message, tier.error.issues);
	process.exit(1);
}
console.log('Tier saved:', tier.data);
process.exit(0);
