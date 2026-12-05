/**
 * The billing rules over their dependencies (the stored rows and the Mercado
 * Pago client), so they run without a database or network in tests.
 *
 * - Every signed-in user can use billing: a user without access to the cloud
 *   must be able to pay, even before they own a workspace.
 * - A subscription belongs to a user; every query is filtered by the session user id.
 * - A user has at most one subscription that is not cancelled. There is no
 *   proration: changing plans is cancelling, then subscribing again once the
 *   paid period of the cancelled subscription has ended.
 * - Webhook events are confirmed by `@templr/mercadopago` before they get here,
 *   and each one is applied once.
 * - An approved payment queues its receipt email, once per payment; the
 *   receipt outbox (`receipts/outbox.ts`) sends it later.
 *
 * @module
 */

import type { Invoice, MercadoPago, MercadoPagoError, Payment, Subscription, WebhookEvent } from '@templr/mercadopago';
import { attempt, BillingError, type BillingResult, failure, fromZodError, success } from '../errors';
import { type NewReceipt, receiptFor } from '../receipts/variables';
import type { BillingTierRow } from '../tiers/schemas';
import {
	type BillingOverview,
	type BillingPaymentListRow,
	type BillingPaymentRow,
	type BillingPlan,
	type BillingPlanRow,
	type BillingSubscription,
	type BillingSubscriptionRow,
	type CreateBillingPlanInput,
	createBillingPlanInputSchema,
	groupPlansByPeriod,
	type SubscribeInput,
	subscribeInputSchema,
	toBillingPayment,
	toBillingPlan,
	toBillingSubscription,
} from './schemas';

/** How many payments the overview shows. */
export const OVERVIEW_PAYMENT_LIMIT = 50;

/** The prefix of the `external_reference` sent to Mercado Pago, followed by the user id. */
const USER_REFERENCE_PREFIX = 'user:';

/** The values of a subscription row that come from Mercado Pago. */
export type SubscriptionValues = Omit<BillingSubscriptionRow, 'createdAt' | 'id' | 'updatedAt'>;

/** The values of a payment row that come from Mercado Pago. */
export type PaymentValues = Omit<BillingPaymentRow, 'createdAt' | 'id' | 'updatedAt'>;

/** The stored plans, subscriptions, payments and processed events. */
export interface BillingRepository {
	/** The active plan with this id, or `undefined`. */
	readonly findActivePlan: (id: string) => Promise<BillingPlanRow | undefined>;
	/** The user's subscription that is not cancelled, or `undefined`. */
	readonly findCurrentSubscription: (userId: string) => Promise<BillingSubscriptionRow | undefined>;
	/** The user's latest `cancelled` subscription whose paid period ends after `now`, or `undefined`. */
	readonly findPaidCancelledSubscription: (userId: string, now: Date) => Promise<BillingSubscriptionRow | undefined>;
	/** The plan with this id, active or not, or `undefined`. */
	readonly findPlan: (id: string) => Promise<BillingPlanRow | undefined>;
	/** The plan mirroring this Mercado Pago plan, or `undefined`. */
	readonly findPlanByMercadoPagoId: (mercadopagoPlanId: string) => Promise<BillingPlanRow | undefined>;
	/** The subscription with this id, or `undefined`. */
	readonly findSubscription: (id: string) => Promise<BillingSubscriptionRow | undefined>;
	/** The subscription with this Mercado Pago id, or `undefined`. */
	readonly findSubscriptionByMercadoPagoId: (mercadopagoSubscriptionId: string) => Promise<BillingSubscriptionRow | undefined>;
	/** The tier with this key, active or not, or `undefined`. */
	readonly findTierByKey: (key: string) => Promise<BillingTierRow | undefined>;
	/** Inserts a plan and returns its row. */
	readonly insertPlan: (values: Omit<BillingPlanRow, 'active' | 'createdAt' | 'id' | 'updatedAt'>) => Promise<BillingPlanRow>;
	/** Queues a receipt unless its payment already has one, and returns whether it was queued. */
	readonly insertReceipt: (receipt: NewReceipt) => Promise<boolean>;
	/** Whether this event was already applied. */
	readonly isEventProcessed: (eventId: string) => Promise<boolean>;
	/** The active plans, in page order. */
	readonly listActivePlans: () => Promise<readonly BillingPlanRow[]>;
	/** The user's latest payments, newest first, with whether each has a receipt. */
	readonly listPayments: (userId: string, limit: number) => Promise<readonly BillingPaymentListRow[]>;
	/** Records that this event was applied. */
	readonly markEventProcessed: (eventId: string, type: string) => Promise<void>;
	/** Updates the payment with the same Mercado Pago id, if stored, and returns its row. */
	readonly updatePaymentByMercadoPagoId: (
		mercadopagoPaymentId: string,
		changes: Pick<PaymentValues, 'amountRefunded' | 'paidAt' | 'status' | 'statusDetail'>
	) => Promise<BillingPaymentRow | undefined>;
	/** Changes the plan mirroring this Mercado Pago plan. */
	readonly updatePlanByMercadoPagoId: (mercadopagoPlanId: string, changes: Pick<BillingPlanRow, 'amount' | 'currency' | 'frequency' | 'frequencyType'>) => Promise<void>;
	/** Inserts the payment, or updates the one with the same Mercado Pago id. */
	readonly upsertPayment: (values: PaymentValues) => Promise<BillingPaymentRow>;
	/** Inserts the subscription, or updates the one with the same Mercado Pago id. */
	readonly upsertSubscription: (values: SubscriptionValues) => Promise<BillingSubscriptionRow>;
}

/** The Mercado Pago operations billing uses. */
export type BillingMercadoPago = Pick<MercadoPago, 'payments' | 'plans' | 'subscriptions'>;

/** What the service depends on. */
export interface BillingServiceDeps {
	/** The Mercado Pago client. */
	readonly mercadoPago: BillingMercadoPago;
	/** Returns the current time. */
	readonly now: () => Date;
	/** The stored rows. */
	readonly repository: BillingRepository;
}

/** Whether a webhook event changed the stored data. */
export interface AppliedEvent {
	readonly applied: boolean;
}

/** The billing operations. */
export interface BillingService {
	/** Applies a confirmed webhook event of `@templr/mercadopago`, once. */
	readonly applyEvent: (event: WebhookEvent) => Promise<BillingResult<AppliedEvent>>;
	/** Cancels the user's subscription. It is final: it is never charged again. */
	readonly cancel: (userId: string) => Promise<BillingResult<BillingSubscription>>;
	/** Creates a plan in Mercado Pago and stores it. For operators; no user is involved. */
	readonly createPlan: (input: CreateBillingPlanInput) => Promise<BillingResult<BillingPlan>>;
	/** The plans, the current subscription and the latest payments of the user. */
	readonly overview: (userId: string) => Promise<BillingResult<BillingOverview>>;
	/** Subscribes the user to a plan with a card token. */
	readonly subscribe: (userId: string, input: SubscribeInput) => Promise<BillingResult<BillingSubscription>>;
}

/**
 * Creates the billing operations.
 *
 * @param deps - The repository, the Mercado Pago client and the clock.
 */
export function billingService(deps: BillingServiceDeps): BillingService {
	const { mercadoPago, now, repository } = deps;

	/** The subscription whose plan still applies: the one not cancelled, otherwise a cancelled one whose paid period has not ended. */
	async function unendedSubscription(userId: string): Promise<BillingSubscriptionRow | undefined> {
		return (await repository.findCurrentSubscription(userId)) ?? (await repository.findPaidCancelledSubscription(userId, now()));
	}

	/**
	 * Stores a subscription confirmed by Mercado Pago, keeping the stored user and
	 * plan when the subscription has none. The paid period ends at the next
	 * charge while it is active; after cancelling, the stored end is kept, so
	 * the plan lasts until then.
	 */
	async function storeSubscription(
		subscription: Subscription,
		known: { readonly paidUntil?: Date | null; readonly payerEmail?: string | null; readonly planId?: string | null; readonly userId: string | null }
	) {
		const plan = subscription.planId ? await repository.findPlanByMercadoPagoId(subscription.planId) : undefined;
		const nextPaymentAt = subscription.status === 'cancelled' || !subscription.nextPaymentDate ? null : new Date(subscription.nextPaymentDate);
		return await repository.upsertSubscription({
			amount: subscription.amount,
			cancelledAt: subscription.status === 'cancelled' ? (subscription.updatedAt ? new Date(subscription.updatedAt) : now()) : null,
			currency: subscription.currency,
			frequency: subscription.frequency,
			frequencyType: subscription.frequencyType,
			mercadopagoPlanId: subscription.planId,
			mercadopagoSubscriptionId: subscription.id,
			nextPaymentAt,
			paidUntil: subscription.status === 'cancelled' ? (known.paidUntil ?? null) : (nextPaymentAt ?? known.paidUntil ?? null),
			payerEmail: known.payerEmail ?? null,
			planId: plan?.id ?? known.planId ?? null,
			status: subscription.status,
			userId: known.userId,
		});
	}

	/**
	 * Queues the receipt of a stored payment once it is approved. Queued before
	 * the event is marked processed, so a failure is retried with the event.
	 */
	async function queueReceipt(payment: BillingPaymentRow, payerEmail: string | null): Promise<BillingResult<null>> {
		if (payment.status !== 'approved') return success(null);
		const source = await attempt('Could not read the receipt data.', async () => {
			const subscription = payment.subscriptionId ? await repository.findSubscription(payment.subscriptionId) : undefined;
			const plan = subscription?.planId ? await repository.findPlan(subscription.planId) : undefined;
			return { plan: plan ?? null, subscription: subscription ?? null };
		});
		if (!source.ok) return source;
		const receipt = receiptFor({ ...source.data, now: now(), payerEmail, payment });
		if (!receipt) return success(null);
		const queued = await attempt('Could not queue the receipt.', () => repository.insertReceipt(receipt));
		return queued.ok ? success(null) : queued;
	}

	/** Stores the payment of an invoice for a stored subscription. */
	async function storeInvoicePayment(invoice: Invoice): Promise<BillingResult<AppliedEvent>> {
		const paymentId = invoice.payment?.id;
		if (!paymentId) return success({ applied: false });
		const subscription = await attempt('Could not read the subscription.', () => repository.findSubscriptionByMercadoPagoId(invoice.subscriptionId));
		if (!subscription.ok) return subscription;
		const linked = subscription.data;
		if (!linked) return success({ applied: false });

		const payment = await mercadoPago.payments.getPayment(paymentId);
		if (!payment.ok) return failure(fromProvider(payment.error));
		const stored = await attempt('Could not store the payment.', () => repository.upsertPayment(paymentValues(payment.data, { invoiceId: invoice.id, subscription: linked })));
		if (!stored.ok) return stored;
		const queued = await queueReceipt(stored.data, payment.data.payerEmail);
		return queued.ok ? success({ applied: true }) : queued;
	}

	async function apply(event: WebhookEvent): Promise<BillingResult<AppliedEvent>> {
		switch (event.type) {
			case 'ignored':
				return success({ applied: false });
			case 'plan.updated': {
				const { plan } = event;
				const updated = await attempt('Could not update the plan.', () =>
					repository.updatePlanByMercadoPagoId(plan.id, { amount: plan.amount, currency: plan.currency, frequency: plan.frequency, frequencyType: plan.frequencyType })
				);
				return updated.ok ? success({ applied: true }) : updated;
			}
			case 'subscription.authorized':
			case 'subscription.cancelled':
			case 'subscription.paused':
			case 'subscription.pending': {
				const { subscription } = event;
				const stored = await attempt('Could not read the subscription.', () => repository.findSubscriptionByMercadoPagoId(subscription.id));
				if (!stored.ok) return stored;
				const userId = stored.data?.userId ?? userIdOf(subscription.externalReference);
				// A subscription created outside Templr (no stored row, no user reference) is not ours.
				if (!stored.data && !userId) return success({ applied: false });
				const saved = await attempt('Could not store the subscription.', () =>
					storeSubscription(subscription, { paidUntil: stored.data?.paidUntil, payerEmail: stored.data?.payerEmail, planId: stored.data?.planId, userId: userId ?? null })
				);
				return saved.ok ? success({ applied: true }) : saved;
			}
			case 'invoice.cancelled':
			case 'invoice.failed':
			case 'invoice.paid':
			case 'invoice.pending':
			case 'invoice.retrying':
			case 'invoice.scheduled':
				return await storeInvoicePayment(event.invoice);
			default: {
				// Every `payment.*` event: only payments already linked to a subscription (through their invoice) are tracked.
				const { payment } = event;
				const updated = await attempt('Could not update the payment.', () =>
					repository.updatePaymentByMercadoPagoId(payment.id, {
						amountRefunded: payment.amountRefunded,
						paidAt: payment.approvedAt ? new Date(payment.approvedAt) : null,
						status: payment.status,
						statusDetail: payment.statusDetail,
					})
				);
				if (!updated.ok) return updated;
				if (!updated.data) return success({ applied: false });
				const queued = await queueReceipt(updated.data, payment.payerEmail);
				return queued.ok ? success({ applied: true }) : queued;
			}
		}
	}

	return {
		async applyEvent(event) {
			if (event.type === 'ignored') return success({ applied: false });
			const processed = await attempt('Could not read the processed events.', () => repository.isEventProcessed(event.id));
			if (!processed.ok) return processed;
			if (processed.data) return success({ applied: false });

			const applied = await apply(event);
			// Not marked when it fails, so Mercado Pago's retry applies it again.
			if (!applied.ok) return applied;
			const marked = await attempt('Could not record the processed event.', () => repository.markEventProcessed(event.id, event.type));
			return marked.ok ? applied : marked;
		},

		async cancel(userId) {
			const current = await attempt('Could not read the subscription.', () => repository.findCurrentSubscription(userId));
			if (!current.ok) return current;
			if (!current.data) return failure(new BillingError('not_found', 'There is no subscription to cancel.'));
			const row = current.data;

			const cancelled = await mercadoPago.subscriptions.cancel(row.mercadopagoSubscriptionId, { idempotencyKey: `cancel:${row.mercadopagoSubscriptionId}` });
			if (!cancelled.ok) return failure(fromProvider(cancelled.error));
			const saved = await attempt('Could not store the subscription.', () => storeSubscription(cancelled.data, row));
			return saved.ok ? success(toBillingSubscription(saved.data)) : saved;
		},

		async createPlan(input) {
			const parsed = createBillingPlanInputSchema.safeParse(input);
			if (!parsed.success) return failure(fromZodError('invalid_input', 'Invalid plan.', parsed.error));
			const { backUrl, description, name, position, tier: tierKey, ...recurrence } = parsed.data;

			// Checked before Mercado Pago, so a typo does not leave a plan there without its row here.
			const tier = await attempt('Could not read the tier.', () => repository.findTierByKey(tierKey));
			if (!tier.ok) return tier;
			if (!tier.data) return failure(new BillingError('not_found', `The tier "${tierKey}" does not exist.`));
			const tierId = tier.data.id;

			const created = await mercadoPago.plans.create({ ...recurrence, backUrl, title: name });
			if (!created.ok) return failure(fromProvider(created.error));
			const plan = created.data;
			const stored = await attempt('Could not store the plan.', () =>
				repository.insertPlan({
					amount: plan.amount,
					currency: plan.currency,
					description,
					frequency: plan.frequency,
					frequencyType: plan.frequencyType,
					mercadopagoPlanId: plan.id,
					name,
					position,
					tierId,
				})
			);
			return stored.ok ? success(toBillingPlan(stored.data)) : stored;
		},

		async overview(userId) {
			const read = await attempt('Could not read the billing data.', () =>
				Promise.all([repository.listActivePlans(), unendedSubscription(userId), repository.listPayments(userId, OVERVIEW_PAYMENT_LIMIT)])
			);
			if (!read.ok) return read;
			const [plans, subscription, payments] = read.data;
			const offered = plans.map(toBillingPlan);
			return success({
				payments: payments.map(toBillingPayment),
				plans: offered,
				plansByPeriod: groupPlansByPeriod(offered),
				subscription: subscription ? toBillingSubscription(subscription) : null,
			});
		},

		async subscribe(userId, input) {
			const parsed = subscribeInputSchema.safeParse(input);
			if (!parsed.success) return failure(fromZodError('invalid_input', 'Invalid subscription.', parsed.error));
			const read = await attempt('Could not read the billing data.', () => Promise.all([repository.findActivePlan(parsed.data.planId), unendedSubscription(userId)]));
			if (!read.ok) return read;
			const [plan, current] = read.data;
			if (!plan) return failure(new BillingError('not_found', 'The plan does not exist.'));
			if (current?.status === 'cancelled') return failure(new BillingError('already_subscribed', 'The current plan lasts until its paid period ends; subscribe to another plan after that.'));
			if (current) return failure(new BillingError('already_subscribed', 'Cancel the current subscription before subscribing to another plan.'));

			const created = await mercadoPago.subscriptions.create(
				{ cardTokenId: parsed.data.cardTokenId, externalReference: `${USER_REFERENCE_PREFIX}${userId}`, payerEmail: parsed.data.payerEmail, planId: plan.mercadopagoPlanId },
				// A card token is single-use, so it identifies this attempt: a retry of the same request is applied once.
				{ idempotencyKey: `subscribe:${parsed.data.cardTokenId}` }
			);
			if (!created.ok) return failure(fromProvider(created.error));
			const saved = await attempt('Could not store the subscription.', () => storeSubscription(created.data, { payerEmail: parsed.data.payerEmail, planId: plan.id, userId }));
			return saved.ok ? success(toBillingSubscription(saved.data)) : saved;
		},
	};
}

/** The user id of an `external_reference` sent by {@link BillingService.subscribe}, or `null`. */
function userIdOf(externalReference: string | null): string | null {
	if (!externalReference?.startsWith(USER_REFERENCE_PREFIX)) return null;
	const id = externalReference.slice(USER_REFERENCE_PREFIX.length);
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
}

/** Maps a payment of Mercado Pago to the values of its row. */
function paymentValues(payment: Payment, link: { readonly invoiceId: string; readonly subscription: BillingSubscriptionRow }): PaymentValues {
	return {
		amount: payment.amount,
		amountRefunded: payment.amountRefunded,
		cardLastFourDigits: payment.cardLastFourDigits,
		currency: payment.currency,
		mercadopagoInvoiceId: link.invoiceId,
		mercadopagoPaymentId: payment.id,
		paidAt: payment.approvedAt ? new Date(payment.approvedAt) : null,
		paymentMethodId: payment.paymentMethodId,
		status: payment.status,
		statusDetail: payment.statusDetail,
		subscriptionId: link.subscription.id,
		userId: link.subscription.userId,
	};
}

/** Maps a Mercado Pago error: rejections the payer can fix become `payment_rejected`, the rest `provider_error`. */
function fromProvider(error: MercadoPagoError): BillingError {
	if (error.code === 'bad_request') return new BillingError('payment_rejected', error.message, { cause: error, issues: error.issues });
	return new BillingError('provider_error', 'Mercado Pago could not complete the request. Try again later.', { cause: error });
}
