import { beforeEach, describe, expect, test } from 'bun:test';
import {
	type CreateSubscriptionInput,
	type Invoice,
	MercadoPagoError,
	type MercadoPagoResult,
	type Payment,
	type Payments,
	type Plan,
	type Plans,
	type Subscription,
	type Subscriptions,
	type WebhookEvent,
	type WriteOptions,
} from '@templr/mercadopago';
import type { NewReceipt } from '../receipts/variables';
import type { BillingTierRow } from '../tiers/schemas';
import type { BillingPaymentRow, BillingPlanRow, BillingSubscriptionRow } from './schemas';
import { type BillingRepository, type BillingService, billingService } from './service';

const OWNER = '0b6f7c1e-2d3f-4a5b-8c6d-7e8f9a0b1c2d';
const STRANGER = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const NOW = new Date('2026-12-03T12:00:00.000Z');
const CARD_TOKEN = 'card-token-1';

/** An in-memory repository with the same filters as the PostgreSQL one. */
function memoryRepository() {
	const plans = new Map<string, BillingPlanRow>();
	const subscriptions = new Map<string, BillingSubscriptionRow>();
	const payments = new Map<string, BillingPaymentRow>();
	const events = new Set<string>();
	const receipts = new Map<string, NewReceipt>();
	const tiers = new Map<string, BillingTierRow>([['pro', tierRow('pro')]]);
	const stamp = () => ({ createdAt: new Date(), updatedAt: new Date() });

	const repository: BillingRepository = {
		findActivePlan: id => Promise.resolve([...plans.values()].find(row => row.id === id && row.active)),
		findCurrentSubscription: userId => Promise.resolve([...subscriptions.values()].find(row => row.userId === userId && row.status !== 'cancelled')),
		findPaidCancelledSubscription: (userId, now) =>
			Promise.resolve([...subscriptions.values()].find(row => row.userId === userId && row.status === 'cancelled' && row.paidUntil !== null && row.paidUntil > now)),
		findPlan: id => Promise.resolve(plans.get(id)),
		findPlanByMercadoPagoId: id => Promise.resolve([...plans.values()].find(row => row.mercadopagoPlanId === id)),
		findTierByKey: key => Promise.resolve(tiers.get(key)),
		findSubscription: id => Promise.resolve([...subscriptions.values()].find(row => row.id === id)),
		findSubscriptionByMercadoPagoId: id => Promise.resolve(subscriptions.get(id)),
		insertReceipt: receipt => {
			// Unique by Mercado Pago payment id, like the PostgreSQL table.
			if (receipts.has(receipt.mercadopagoPaymentId)) return Promise.resolve(false);
			receipts.set(receipt.mercadopagoPaymentId, receipt);
			return Promise.resolve(true);
		},
		insertPlan: values => {
			const row: BillingPlanRow = { ...values, ...stamp(), active: true, id: crypto.randomUUID() };
			plans.set(row.id, row);
			return Promise.resolve(row);
		},
		isEventProcessed: id => Promise.resolve(events.has(id)),
		listActivePlans: () => Promise.resolve([...plans.values()].filter(row => row.active).sort((a, b) => a.position - b.position)),
		listPayments: (userId, limit) =>
			Promise.resolve(
				[...payments.values()]
					.filter(row => row.userId === userId)
					.slice(0, limit)
					.map(row => ({ ...row, hasReceipt: receipts.has(row.mercadopagoPaymentId) }))
			),
		markEventProcessed: id => {
			events.add(id);
			return Promise.resolve();
		},
		updatePaymentByMercadoPagoId: (id, changes) => {
			const row = payments.get(id);
			if (!row) return Promise.resolve(undefined);
			const updated = { ...row, ...changes };
			payments.set(id, updated);
			return Promise.resolve(updated);
		},
		updatePlanByMercadoPagoId: (id, changes) => {
			for (const row of plans.values()) if (row.mercadopagoPlanId === id) plans.set(row.id, { ...row, ...changes });
			return Promise.resolve();
		},
		upsertPayment: values => {
			const existing = payments.get(values.mercadopagoPaymentId);
			const row: BillingPaymentRow = existing ? { ...existing, ...values } : { ...values, ...stamp(), id: crypto.randomUUID() };
			payments.set(values.mercadopagoPaymentId, row);
			return Promise.resolve(row);
		},
		upsertSubscription: values => {
			const existing = subscriptions.get(values.mercadopagoSubscriptionId);
			// The stored user, plan and payer are kept on updates, like the PostgreSQL upsert.
			const row: BillingSubscriptionRow = existing
				? { ...existing, ...values, payerEmail: existing.payerEmail, planId: existing.planId, userId: existing.userId }
				: { ...values, ...stamp(), id: crypto.randomUUID() };
			subscriptions.set(values.mercadopagoSubscriptionId, row);
			return Promise.resolve(row);
		},
	};
	return { events, payments, plans, receipts, repository, subscriptions };
}

/** A stored tier with the key `key` and the id `tier-<key>`. */
function tierRow(key: string): BillingTierRow {
	return {
		active: true,
		auditRetentionDays: 90,
		createdAt: NOW,
		id: `tier-${key}`,
		key,
		maxApiKeysPerWorkspace: 10,
		maxEditorsPerWorkspace: 5,
		maxRateLimitPerMinute: 600,
		maxRendersPerMonth: 50_000,
		maxStorageBytes: 2_147_483_648,
		maxTemplatesPerWorkspace: 100,
		maxWorkspaces: 3,
		name: key,
		position: 0,
		updatedAt: NOW,
	};
}

const ok = <T>(data: T): Promise<MercadoPagoResult<T>> => Promise.resolve({ data, ok: true });
const rejected = <T>(error: MercadoPagoError): Promise<MercadoPagoResult<T>> => Promise.resolve({ error, ok: false });
const unexpected = () => Promise.reject(new Error('Not expected in this test.'));

function subscription(overrides: Partial<Subscription> = {}): Subscription {
	return {
		amount: 10,
		chargedAmount: null,
		chargedCount: null,
		createdAt: '2026-12-03T12:00:00.000Z',
		currency: 'USD',
		endsAt: null,
		externalReference: `user:${OWNER}`,
		frequency: 1,
		frequencyType: 'months',
		id: 'mp-sub-1',
		nextPaymentDate: '2027-01-03T12:00:00.000Z',
		payerId: null,
		paymentMethodId: 'visa',
		pendingChargeAmount: null,
		pendingChargeCount: null,
		planId: 'mp-plan-1',
		startsAt: null,
		status: 'authorized',
		title: 'Pro',
		updatedAt: '2026-12-03T12:00:00.000Z',
		...overrides,
	};
}

function payment(overrides: Partial<Payment> = {}): Payment {
	return {
		amount: 10,
		amountRefunded: 0,
		approvedAt: '2026-12-03T12:05:00.000Z',
		cardLastFourDigits: '4242',
		createdAt: '2026-12-03T12:00:00.000Z',
		currency: 'USD',
		description: null,
		externalReference: null,
		id: 'mp-pay-1',
		payerEmail: null,
		paymentMethodId: 'visa',
		paymentTypeId: 'credit_card',
		status: 'approved',
		statusDetail: 'accredited',
		updatedAt: null,
		...overrides,
	};
}

function invoice(overrides: Partial<Invoice> = {}): Invoice {
	return {
		amount: 10,
		createdAt: null,
		currency: 'USD',
		debitDate: null,
		externalReference: null,
		id: 'mp-inv-1',
		payment: { id: 'mp-pay-1', status: 'approved', statusDetail: 'accredited' },
		retryAttempt: 0,
		status: 'processed',
		subscriptionId: 'mp-sub-1',
		title: null,
		updatedAt: null,
		...overrides,
	};
}

const mpPlan: Plan = {
	amount: 10,
	backUrl: 'https://app.example.com/billing',
	billingDay: null,
	billingDayProportional: false,
	createdAt: null,
	currency: 'USD',
	freeTrial: null,
	frequency: 1,
	frequencyType: 'months',
	id: 'mp-plan-1',
	repetitions: null,
	status: 'active',
	subscriberCount: null,
	title: 'Pro',
	updatedAt: null,
};

/** A scripted Mercado Pago client that records the calls billing makes. */
function fakeMercadoPago() {
	const calls = { cancel: [] as string[], createPlan: 0, create: [] as { input: CreateSubscriptionInput; options?: WriteOptions }[], getPayment: [] as string[] };
	const replies = {
		cancel: (): Promise<MercadoPagoResult<Subscription>> => ok(subscription({ status: 'cancelled', updatedAt: '2026-12-04T00:00:00.000Z' })),
		create: (): Promise<MercadoPagoResult<Subscription>> => ok(subscription()),
		getPayment: (): Promise<MercadoPagoResult<Payment>> => ok(payment()),
	};
	const subscriptions: Subscriptions = {
		cancel: id => {
			calls.cancel.push(id);
			return replies.cancel();
		},
		changeCard: unexpected,
		create: (input, options) => {
			calls.create.push({ input, options });
			return replies.create();
		},
		get: unexpected,
		list: unexpected,
		pause: unexpected,
		resume: unexpected,
	};
	const payments: Payments = {
		getInvoice: unexpected,
		getPayment: id => {
			calls.getPayment.push(id);
			return replies.getPayment();
		},
		listInvoices: unexpected,
	};
	const plans: Plans = {
		create: () => {
			calls.createPlan += 1;
			return ok(mpPlan);
		},
		get: unexpected,
		list: unexpected,
		update: unexpected,
	};
	return { calls, client: { payments, plans, subscriptions }, replies };
}

let store: ReturnType<typeof memoryRepository>;
let mp: ReturnType<typeof fakeMercadoPago>;
let service: BillingService;
let planId: string;

beforeEach(async () => {
	store = memoryRepository();
	mp = fakeMercadoPago();
	service = billingService({ mercadoPago: mp.client, now: () => NOW, repository: store.repository });
	const plan = await service.createPlan({ amount: 10, backUrl: 'https://app.example.com/billing', currency: 'usd', frequency: 1, frequencyType: 'months', name: 'Pro', tier: 'pro' });
	if (!plan.ok) throw plan.error;
	planId = plan.data.id;
});

const subscribeOwner = () => service.subscribe(OWNER, { cardTokenId: CARD_TOKEN, payerEmail: 'owner@example.com', planId });

describe('createPlan', () => {
	test('stores the plan created in Mercado Pago', () => {
		const [row] = [...store.plans.values()];
		expect(row).toMatchObject({ amount: 10, currency: 'USD', mercadopagoPlanId: 'mp-plan-1', name: 'Pro', tierId: 'tier-pro' });
	});

	test('rejects an unknown tier without calling Mercado Pago', async () => {
		const created = mp.calls.createPlan;
		const result = await service.createPlan({ amount: 10, backUrl: 'https://app.example.com/billing', currency: 'PEN', frequency: 1, frequencyType: 'months', name: 'Team', tier: 'team' });
		expect(result.error?.code).toBe('not_found');
		expect(mp.calls.createPlan).toBe(created);
		expect(store.plans.size).toBe(1);
	});

	test('rejects an invalid plan without calling Mercado Pago', async () => {
		const result = await service.createPlan({ amount: -1, backUrl: 'not a url', currency: 'dollars', frequency: 0, frequencyType: 'months', name: '', tier: 'pro' });
		expect(result.ok).toBe(false);
		expect(result.error?.code).toBe('invalid_input');
		expect(store.plans.size).toBe(1);
	});
});

describe('access', () => {
	test('a user who owns no workspace can still see the plans and subscribe', async () => {
		const overview = await service.overview(STRANGER);
		expect(overview.data).toMatchObject({ payments: [], subscription: null });
		expect(overview.data?.plans).toHaveLength(1);
		mp.replies.create = () => ok(subscription({ externalReference: `user:${STRANGER}` }));
		const subscribed = await service.subscribe(STRANGER, { cardTokenId: CARD_TOKEN, payerEmail: 'a@example.com', planId });
		expect(subscribed.ok).toBe(true);
		expect(store.subscriptions.get('mp-sub-1')?.userId).toBe(STRANGER);
	});
});

describe('subscribe', () => {
	test('creates the subscription with the user reference and the card token as idempotency key', async () => {
		const result = await subscribeOwner();
		expect(result.ok).toBe(true);
		expect(result.data).toMatchObject({ amount: 10, currency: 'USD', planId, status: 'authorized' });
		expect(mp.calls.create[0]).toEqual({
			input: { cardTokenId: CARD_TOKEN, externalReference: `user:${OWNER}`, payerEmail: 'owner@example.com', planId: 'mp-plan-1' },
			options: { idempotencyKey: `subscribe:${CARD_TOKEN}` },
		});
		expect(store.subscriptions.get('mp-sub-1')).toMatchObject({ payerEmail: 'owner@example.com', userId: OWNER });
	});

	test('a second subscription is refused while one is not cancelled', async () => {
		await subscribeOwner();
		const second = await subscribeOwner();
		expect(second.error?.code).toBe('already_subscribed');
		expect(mp.calls.create).toHaveLength(1);
	});

	test('an unknown or inactive plan is not_found', async () => {
		const result = await service.subscribe(OWNER, { cardTokenId: CARD_TOKEN, payerEmail: 'owner@example.com', planId: crypto.randomUUID() });
		expect(result.error?.code).toBe('not_found');
	});

	test('invalid input is rejected before any call', async () => {
		const result = await service.subscribe(OWNER, { cardTokenId: '', payerEmail: 'nope', planId: 'nope' });
		expect(result.error?.code).toBe('invalid_input');
		expect(mp.calls.create).toHaveLength(0);
	});

	test('a card rejected by Mercado Pago is payment_rejected and nothing is stored', async () => {
		mp.replies.create = () => rejected(new MercadoPagoError('bad_request', 'Card rejected.'));
		const result = await subscribeOwner();
		expect(result.error?.code).toBe('payment_rejected');
		expect(store.subscriptions.size).toBe(0);
	});

	test('other Mercado Pago failures are provider_error', async () => {
		mp.replies.create = () => rejected(new MercadoPagoError('network_error', 'Timeout.'));
		expect((await subscribeOwner()).error?.code).toBe('provider_error');
	});
});

describe('cancel', () => {
	test('cancels the current subscription in Mercado Pago and stores it as cancelled', async () => {
		await subscribeOwner();
		const result = await service.cancel(OWNER);
		expect(mp.calls.cancel).toEqual(['mp-sub-1']);
		expect(result.data).toMatchObject({ nextPaymentAt: null, status: 'cancelled' });
		expect(result.data?.cancelledAt).toEqual(new Date('2026-12-04T00:00:00.000Z'));
	});

	test('keeps the end of the paid period after cancelling', async () => {
		await subscribeOwner();
		const [active] = [...store.subscriptions.values()];
		expect(active?.paidUntil).toEqual(new Date('2027-01-03T12:00:00.000Z'));
		await service.cancel(OWNER);
		const [cancelled] = [...store.subscriptions.values()];
		expect(cancelled).toMatchObject({ nextPaymentAt: null, paidUntil: new Date('2027-01-03T12:00:00.000Z'), status: 'cancelled' });
	});

	test('another plan cannot be subscribed to until the paid period ends', async () => {
		await subscribeOwner();
		await service.cancel(OWNER);
		mp.replies.create = () => ok(subscription({ id: 'mp-sub-2' }));
		const early = await service.subscribe(OWNER, { cardTokenId: 'card-token-2', payerEmail: 'owner@example.com', planId });
		expect(early.error?.code).toBe('already_subscribed');
		expect(mp.calls.create).toHaveLength(1);

		const later = billingService({ mercadoPago: mp.client, now: () => new Date('2027-01-03T12:00:00.000Z'), repository: store.repository });
		expect((await later.subscribe(OWNER, { cardTokenId: 'card-token-3', payerEmail: 'owner@example.com', planId })).ok).toBe(true);
	});

	test('the overview keeps showing a cancelled subscription until its paid period ends', async () => {
		await subscribeOwner();
		await service.cancel(OWNER);
		const during = await service.overview(OWNER);
		expect(during.data?.subscription).toMatchObject({ paidUntil: new Date('2027-01-03T12:00:00.000Z'), status: 'cancelled' });
		const after = await billingService({ mercadoPago: mp.client, now: () => new Date('2027-01-04T00:00:00.000Z'), repository: store.repository }).overview(OWNER);
		expect(after.data?.subscription).toBeNull();
	});

	test('a cancelled subscription cannot be cancelled again', async () => {
		await subscribeOwner();
		await service.cancel(OWNER);
		expect((await service.cancel(OWNER)).error?.code).toBe('not_found');
		expect(mp.calls.cancel).toHaveLength(1);
	});

	test('without a subscription it is not_found', async () => {
		expect((await service.cancel(OWNER)).error?.code).toBe('not_found');
		expect(mp.calls.cancel).toHaveLength(0);
	});
});

describe('overview', () => {
	test('returns the plans, the current subscription and only the user payments', async () => {
		await subscribeOwner();
		await service.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' });
		await store.repository.upsertPayment(paymentValuesOf(STRANGER, 'mp-pay-other'));

		const result = await service.overview(OWNER);
		expect(result.data?.plans.map(plan => plan.name)).toEqual(['Pro']);
		expect(result.data?.plansByPeriod.monthly.map(plan => plan.name)).toEqual(['Pro']);
		expect(result.data?.plansByPeriod.annual).toEqual([]);
		expect(result.data?.subscription?.status).toBe('authorized');
		expect(result.data?.payments).toHaveLength(1);
		expect(result.data?.payments[0]).toMatchObject({ cardLastFourDigits: '4242', hasReceipt: true, paymentMethodId: 'visa', status: 'approved' });
	});
});

/** The values of a payment of another user. */
function paymentValuesOf(userId: string, mercadopagoPaymentId: string) {
	return {
		amount: 5,
		amountRefunded: 0,
		cardLastFourDigits: null,
		currency: 'USD',
		mercadopagoInvoiceId: null,
		mercadopagoPaymentId,
		paidAt: null,
		paymentMethodId: null,
		status: 'approved' as const,
		statusDetail: null,
		subscriptionId: null,
		userId,
	};
}

describe('applyEvent', () => {
	const subscriptionEvent = (id: string, overrides: Partial<Subscription> = {}): WebhookEvent => ({
		id,
		liveMode: false,
		subscription: subscription(overrides),
		type: `subscription.${overrides.status ?? 'authorized'}`,
	});

	test('applies each event once', async () => {
		const first = await service.applyEvent(subscriptionEvent('evt-1'));
		const again = await service.applyEvent(subscriptionEvent('evt-1'));
		expect(first.data).toEqual({ applied: true });
		expect(again.data).toEqual({ applied: false });
		expect(store.events.has('evt-1')).toBe(true);
	});

	test('a subscription created through Templr is linked to its user by the external reference', async () => {
		await service.applyEvent(subscriptionEvent('evt-1'));
		expect(store.subscriptions.get('mp-sub-1')).toMatchObject({ planId, userId: OWNER });
	});

	test('a subscription created outside Templr is ignored', async () => {
		const result = await service.applyEvent(subscriptionEvent('evt-1', { externalReference: 'something-else' }));
		expect(result.data).toEqual({ applied: false });
		expect(store.subscriptions.size).toBe(0);
	});

	test('a status change keeps the stored user and payer', async () => {
		await subscribeOwner();
		await service.applyEvent(subscriptionEvent('evt-2', { externalReference: null, status: 'paused' }));
		expect(store.subscriptions.get('mp-sub-1')).toMatchObject({ payerEmail: 'owner@example.com', status: 'paused', userId: OWNER });
	});

	test('a paid invoice stores its payment, re-fetched from Mercado Pago', async () => {
		await subscribeOwner();
		const result = await service.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' });
		expect(result.data).toEqual({ applied: true });
		expect(mp.calls.getPayment).toEqual(['mp-pay-1']);
		expect(store.payments.get('mp-pay-1')).toMatchObject({ amount: 10, cardLastFourDigits: '4242', mercadopagoInvoiceId: 'mp-inv-1', status: 'approved', userId: OWNER });
	});

	test('an invoice of an unknown subscription is not stored', async () => {
		const result = await service.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' });
		expect(result.data).toEqual({ applied: false });
		expect(store.payments.size).toBe(0);
	});

	test('a payment event updates a stored payment', async () => {
		await subscribeOwner();
		await service.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' });
		await service.applyEvent({ id: 'evt-pay', liveMode: false, payment: payment({ amountRefunded: 10, status: 'refunded' }), type: 'payment.refunded' });
		expect(store.payments.get('mp-pay-1')).toMatchObject({ amountRefunded: 10, status: 'refunded' });
	});

	test('a failed event is not marked, so the retry applies it', async () => {
		await subscribeOwner();
		mp.replies.getPayment = () => rejected(new MercadoPagoError('network_error', 'Timeout.'));
		const failed = await service.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' });
		expect(failed.error?.code).toBe('provider_error');
		expect(store.events.has('evt-inv')).toBe(false);

		mp.replies.getPayment = () => ok(payment());
		expect((await service.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' })).data).toEqual({ applied: true });
	});

	test('an approved payment queues one receipt to the payer with the payment data', async () => {
		await subscribeOwner();
		await service.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' });

		const stored = store.payments.get('mp-pay-1');
		expect(store.receipts.get('mp-pay-1')).toEqual({
			mercadopagoPaymentId: 'mp-pay-1',
			paymentId: stored?.id ?? null,
			recipient: 'owner@example.com',
			variables: {
				amount: '10.00',
				billing_period: 'Monthly',
				card_brand: 'visa',
				card_last_four: '4242',
				currency: 'USD',
				date: new Date('2026-12-03T12:05:00.000Z').toUTCString(),
				payer_email: 'owner@example.com',
				payment_id: 'mp-pay-1',
				plan: 'Pro',
			},
		});
	});

	test('a payment notified more than once queues a single receipt', async () => {
		await subscribeOwner();
		await service.applyEvent({ id: 'evt-inv-1', invoice: invoice(), liveMode: false, type: 'invoice.paid' });
		await service.applyEvent({ id: 'evt-inv-2', invoice: invoice({ status: 'processed' }), liveMode: false, type: 'invoice.paid' });
		await service.applyEvent({ id: 'evt-pay', liveMode: false, payment: payment(), type: 'payment.approved' });

		expect(store.receipts.size).toBe(1);
	});

	test('a payment that is not approved queues no receipt until it is', async () => {
		await subscribeOwner();
		mp.replies.getPayment = () => ok(payment({ approvedAt: null, status: 'in_process' }));
		await service.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' });
		expect(store.receipts.size).toBe(0);

		await service.applyEvent({ id: 'evt-pay', liveMode: false, payment: payment(), type: 'payment.approved' });
		expect(store.receipts.get('mp-pay-1')?.recipient).toBe('owner@example.com');
	});

	test('a receipt that cannot be queued fails the event, so the retry queues it', async () => {
		await subscribeOwner();
		const insertReceipt = store.repository.insertReceipt;
		const failing = { ...store.repository, insertReceipt: () => Promise.reject(new Error('Connection lost.')) };
		const failingService = billingService({ mercadoPago: mp.client, now: () => NOW, repository: failing });

		const failed = await failingService.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' });
		expect(failed.error?.code).toBe('database_error');
		expect(store.events.has('evt-inv')).toBe(false);

		const retried = billingService({ mercadoPago: mp.client, now: () => NOW, repository: { ...store.repository, insertReceipt } });
		expect((await retried.applyEvent({ id: 'evt-inv', invoice: invoice(), liveMode: false, type: 'invoice.paid' })).data).toEqual({ applied: true });
		expect(store.receipts.size).toBe(1);
	});

	test('ignored events change nothing', async () => {
		const result = await service.applyEvent({ id: 'evt-x', liveMode: null, topic: 'merchant_order', type: 'ignored' });
		expect(result.data).toEqual({ applied: false });
		expect(store.events.size).toBe(0);
	});

	test('a plan update changes the stored plan', async () => {
		await service.applyEvent({ id: 'evt-plan', liveMode: false, plan: { ...mpPlan, amount: 12 }, type: 'plan.updated' });
		expect(store.plans.get(planId)?.amount).toBe(12);
	});
});
