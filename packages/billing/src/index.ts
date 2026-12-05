/**
 * `@templr/billing`: Templr's subscriptions, charged through Mercado Pago with
 * `@templr/mercadopago`.
 *
 * Billing is optional: without the Mercado Pago variables `createBilling`
 * returns `null` and the app has no billing. A subscription belongs to a user;
 * every signed-in user can use billing. Plan changes are not prorated: cancel,
 * then subscribe to the other plan once the paid period ends. Each plan sells
 * a tier, whose quotas apply to its subscribers until the paid period ends;
 * without billing nothing is limited (`entitlementFor`, `configuredQuotas`) and everyone has
 * access (`accessFor`): with it, a user has access through their own plan or
 * the plan of the owner of a workspace they belong to. Every approved payment
 * queues one receipt email; `receipts.sendDue` sends the queued ones, right
 * after the webhook and on a schedule for retries, and
 * `receiptDocuments.forPayment` renders a receipt for the user to view and print.
 * `readWorkspacePayments` lists the payments of a workspace owner, a page at a time.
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

export { type BillingConfig, type BillingEnvironment, billingConfigFromEnv, MIN_CRON_SECRET_LENGTH } from './config/env';
export { BillingError, type BillingErrorCode, type BillingFailure, type BillingResult } from './errors';
export { type Billing, createBilling } from './manage/manage';
export {
	type BillingOverview,
	type BillingPayment,
	type BillingPaymentListRow,
	type BillingPlan,
	type BillingSubscription,
	type CreateBillingPlanInput,
	createBillingPlanInputSchema,
	groupPlansByPeriod,
	type PlansByPeriod,
	type SubscribeInput,
	subscribeInputSchema,
} from './manage/schemas';
export { type AppliedEvent, type BillingMercadoPago, type BillingRepository, type BillingService, type BillingServiceDeps, billingService, OVERVIEW_PAYMENT_LIMIT } from './manage/service';
export { readWorkspacePayments } from './payments/read';
export { paymentReceiptUrl, RECEIPT_PARAM, SUBSCRIPTION_PATH } from './payments/receipt-url';
export { configuredQuotas, createQuotas } from './quotas/configured';
export {
	type AuditRetention,
	monthOf,
	type OwnedWorkspace,
	type QuotaCaller,
	type QuotaRepository,
	type QuotaService,
	type QuotaServiceDeps,
	type QuotaUsage,
	quotaOf,
	quotaService,
	type RenderReservation,
	type SharedWorkspace,
	type UsageOverview,
	type WorkspaceUsage,
	withinQuota,
} from './quotas/service';
export {
	type ReceiptDocument,
	type ReceiptDocumentRepository,
	type ReceiptDocuments,
	type ReceiptDocumentsDeps,
	receiptDocuments,
	receiptFallbackHtml,
} from './receipts/document';
export {
	type BillingReceiptRow,
	MAX_RECEIPT_ATTEMPTS,
	nextAttemptAfter,
	RECEIPT_BATCH_SIZE,
	RECEIPT_LEASE_MS,
	RECEIPT_RETRY_DELAYS_MS,
	type ReceiptOutbox,
	type ReceiptOutboxDeps,
	type ReceiptRepository,
	receiptOutbox,
	type SendReceipt,
	type SentReceipts,
} from './receipts/outbox';
export { mailReceipts, type ReceiptSenderDeps } from './receipts/sender';
export { billingPeriodOf, type NewReceipt, type ReceiptSource, type ReceiptVariables, receiptFallback, receiptFor, receiptVariablesSchema } from './receipts/variables';
export {
	BILLING_PERIODS,
	type BillingPeriod,
	type BillingTier,
	type PublicTier,
	periodOf,
	type TierPrice,
	type TierQuotas,
	tierQuotasSchema,
	type UpsertTierInput,
	upsertTierInputSchema,
} from './tiers/schemas';
export {
	type AccessSubscription,
	accessFor,
	type Entitlement,
	entitlementFor,
	entitlingSubscription,
	grantsAccess,
	isPaidCancelled,
	type TierRepository,
	type TierService,
	type TierServiceDeps,
	tierService,
	UNLIMITED,
} from './tiers/service';
