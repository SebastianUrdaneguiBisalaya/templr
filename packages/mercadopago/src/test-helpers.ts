/**
 * Helpers shared by the tests of this package. Not exported from `index.ts`.
 *
 * @module
 */

import type { Fetch } from './client/http';

/** A request captured by {@link fakeFetch}. */
export interface Call {
	readonly body: string | null;
	readonly headers: Readonly<Record<string, string>>;
	readonly method: string;
	readonly url: string;
}

/** A scripted response: a status and a JSON body, or a thrown error. */
export type Reply = { readonly body: object; readonly status: number } | { readonly throws: Error };

/**
 * A `fetch` replacement that answers with the replies in order (the last one
 * repeats) and records every call. No network is used.
 */
export function fakeFetch(...replies: readonly Reply[]): { readonly calls: Call[]; readonly fetcher: Fetch } {
	const calls: Call[] = [];
	const fetcher: Fetch = async (url, init) => {
		const headers = Object.fromEntries(new Headers(init.headers).entries());
		calls.push({ body: typeof init.body === 'string' ? init.body : null, headers, method: init.method ?? 'GET', url });
		const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
		if (!reply) throw new Error('No reply scripted.');
		if ('throws' in reply) throw reply.throws;
		return await Promise.resolve(Response.json(reply.body, { status: reply.status }));
	};
	return { calls, fetcher };
}

/** A plan response as Mercado Pago returns it. */
export const planResponse = {
	auto_recurring: { currency_id: 'USD', frequency: 1, frequency_type: 'months', transaction_amount: 9.99 },
	back_url: 'https://example.com/billing',
	date_created: '2026-12-01T10:00:00.000-04:00',
	id: '2c938084726fca480172750000000000',
	init_point: 'https://www.mercadopago.com.pe/subscriptions/checkout?preapproval_plan_id=2c938084726fca480172750000000000',
	last_modified: '2026-12-01T10:00:00.000-04:00',
	reason: 'Pro',
	status: 'active',
};

/** A subscription response as Mercado Pago returns it. */
export const subscriptionResponse = {
	auto_recurring: { currency_id: 'USD', frequency: 1, frequency_type: 'months', transaction_amount: 9.99 },
	date_created: '2026-12-01T10:00:00.000-04:00',
	external_reference: 'account_123',
	id: '2c9380847e9b451c017ea1bd70ba0219',
	last_modified: '2026-12-01T10:00:00.000-04:00',
	next_payment_date: '2027-01-01T10:00:00.000-04:00',
	payer_id: 123456,
	payment_method_id: 'visa',
	preapproval_plan_id: '2c938084726fca480172750000000000',
	reason: 'Pro',
	status: 'authorized',
};

/** An invoice response as Mercado Pago returns it. */
export const invoiceResponse = {
	currency_id: 'USD',
	date_created: '2026-12-01T10:00:00.000-04:00',
	debit_date: '2026-12-01T10:00:00.000-04:00',
	id: 6114264375,
	last_modified: '2026-12-01T10:05:00.000-04:00',
	payment: { id: 1234567890, status: 'approved', status_detail: 'accredited' },
	preapproval_id: '2c9380847e9b451c017ea1bd70ba0219',
	reason: 'Pro',
	retry_attempt: 0,
	status: 'processed',
	transaction_amount: 9.99,
	type: 'scheduled',
};

/** A payment response as Mercado Pago returns it. */
export const paymentResponse = {
	card: { last_four_digits: '4242' },
	currency_id: 'USD',
	date_approved: '2026-12-01T10:05:00.000-04:00',
	date_created: '2026-12-01T10:04:00.000-04:00',
	date_last_updated: '2026-12-01T10:05:00.000-04:00',
	description: 'Pro',
	id: 1234567890,
	payer: { email: 'jane@example.com' },
	payment_method_id: 'visa',
	payment_type_id: 'credit_card',
	status: 'approved',
	status_detail: 'accredited',
	transaction_amount: 9.99,
};
