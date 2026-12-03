/**
 * `@templr/billing`: Templr's subscriptions, charged through Mercado Pago with
 * `@templr/mercadopago`.
 *
 * Billing is optional: without the Mercado Pago variables `createBilling`
 * returns `null` and the app has no billing. A subscription belongs to a user;
 * only users who own a workspace can use billing. Plan changes are not
 * prorated: cancel, then subscribe to the other plan.
 *
 * @example
 * ```ts
 * import { createBilling } from '@templr/billing';
 *
 * const billing = createBilling();
 * if (billing.ok && billing.data) {
 * 	const overview = await billing.data.service.overview(userId);
 * }
 * ```
 *
 * @packageDocumentation
 */

export { type BillingConfig, type BillingEnvironment, billingConfigFromEnv } from './config/env';
export { BillingError, type BillingErrorCode, type BillingFailure, type BillingResult } from './errors';
export { type Billing, createBilling } from './manage/manage';
export {
	type BillingOverview,
	type BillingPayment,
	type BillingPlan,
	type BillingSubscription,
	type CreateBillingPlanInput,
	createBillingPlanInputSchema,
	type SubscribeInput,
	subscribeInputSchema,
} from './manage/schemas';
export { type AppliedEvent, type BillingMercadoPago, type BillingRepository, type BillingService, type BillingServiceDeps, billingService, OVERVIEW_PAYMENT_LIMIT } from './manage/service';
