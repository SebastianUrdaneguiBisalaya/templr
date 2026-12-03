/**
 * `@templr/mercadopago`: recurring subscriptions with Mercado Pago, agnostic to
 * any business logic, fully typed and validated with Zod.
 *
 * - Plans: how much and how often to charge (`/preapproval_plan`).
 * - Subscriptions: subscribe a payer with a card token, pause, resume, cancel, change the card (`/preapproval`).
 * - Payments: the invoices of a subscription and their payments.
 * - Webhooks: `x-signature` verification, re-fetch of the notified resource and typed events.
 *
 * Card data never reaches the backend: the browser tokenizes the card with
 * Mercado Pago's own code and only the card token is sent here. Every write
 * sends an `X-Idempotency-Key`. Plan changes are not prorated: cancel the
 * subscription and create a new one. Every error is returned as a
 * {@link MercadoPagoResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { createMercadoPago } from '@templr/mercadopago';
 *
 * const created = createMercadoPago({ accessToken, webhookSecret });
 * if (!created.ok) return console.error(created.error.issues);
 * const mercadoPago = created.data;
 *
 * const plan = await mercadoPago.plans.create({
 * 	amount: 9.99, backUrl: 'https://example.com/billing', currency: 'USD',
 * 	frequency: 1, frequencyType: 'months', title: 'Pro',
 * });
 * if (!plan.ok) return console.error(plan.error.code, plan.error.message);
 *
 * const subscription = await mercadoPago.subscriptions.create({
 * 	cardTokenId, externalReference: 'account_123', payerEmail: 'jane@example.com', planId: plan.data.id,
 * });
 * ```
 *
 * @packageDocumentation
 */

export { DEFAULT_BASE_URL, type MercadoPagoConfig } from './client/config';
export type { Fetch } from './client/http';
export { MercadoPagoError, type MercadoPagoErrorCode, type MercadoPagoErrorOptions } from './errors';
export { createMercadoPago, type MercadoPago, type MercadoPagoRuntime } from './mercadopago';
export type { Payments } from './payments/payments';
export type { Invoice, InvoiceStatus, ListInvoicesInput, Payment, PaymentStatus } from './payments/schemas';
export type { Plans } from './plans/plans';
export type { CreatePlanInput, ListPlansInput, Plan, UpdatePlanInput } from './plans/schemas';
export type { Pagination } from './shared/schemas';
export type { ChangeCardInput, CreateSubscriptionInput, ListSubscriptionsInput, Subscription, SubscriptionStatus } from './subscriptions/schemas';
export type { Subscriptions } from './subscriptions/subscriptions';
export type { MercadoPagoFailure, MercadoPagoResult, MercadoPagoSuccess, Page, WriteOptions } from './types';
export type { IgnoredEvent, InvoiceEvent, InvoiceEventType, PaymentEvent, PlanEvent, SubscriptionEvent, WebhookEvent } from './webhooks/events';
export { type SignatureInput, signatureManifest, type VerifiedSignature, verifySignature } from './webhooks/signature';
export type { Webhooks } from './webhooks/webhooks';
