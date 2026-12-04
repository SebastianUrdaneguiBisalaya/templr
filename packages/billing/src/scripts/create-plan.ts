/**
 * Creates a plan in Mercado Pago and stores it, so it is offered on the
 * billing page. `tier` is the key of the tier the plan sells (see
 * `billing:upsert-tier`); a plan billed every month is its monthly price, one
 * billed every 12 months its annual price. Reads the Mercado Pago and database variables from the root `.env`.
 *
 * @example
 * ```sh
 * bun run --filter @templr/billing billing:create-plan '{"name":"Pro monthly","tier":"pro","amount":35,"currency":"PEN","frequency":1,"frequencyType":"months","backUrl":"https://app.example.com/billing"}'
 * ```
 *
 * @module
 */

import { createBilling } from '../manage/manage';

const [json] = process.argv.slice(2);
if (!json) {
	console.error('Usage: billing:create-plan \'{"name":"Pro monthly","tier":"pro","amount":35,"currency":"PEN","frequency":1,"frequencyType":"months","backUrl":"https://..."}\'');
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

const plan = await billing.data.service.createPlan(JSON.parse(json));
if (!plan.ok) {
	console.error(plan.error.code, plan.error.message, plan.error.issues);
	process.exit(1);
}
console.log('Plan created:', plan.data);
process.exit(0);
