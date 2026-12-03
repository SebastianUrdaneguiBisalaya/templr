/**
 * The recurring charges of a subscription and their payments.
 *
 * @module
 */

import { type HttpClient, segment } from '../client/http';
import { pageSchema, parseInput } from '../shared/schemas';
import type { MercadoPagoResult, Page } from '../types';
import { type Invoice, invoiceSchema, type ListInvoicesInput, listInvoicesInputSchema, type Payment, paymentSchema } from './schemas';

/** Read operations on invoices and payments. */
export interface Payments {
	/** Gets one invoice (scheduled charge of a subscription) by id. */
	getInvoice(id: string): Promise<MercadoPagoResult<Invoice>>;
	/** Gets a payment by id. */
	getPayment(id: string): Promise<MercadoPagoResult<Payment>>;
	/** Lists the invoices of a subscription, newest first. */
	listInvoices(subscriptionId: string, input?: ListInvoicesInput): Promise<MercadoPagoResult<Page<Invoice>>>;
}

/**
 * Creates the invoice and payment operations.
 *
 * @param http - The HTTP client.
 */
export function createPayments(http: HttpClient): Payments {
	return {
		async getInvoice(id) {
			return await http.request({ method: 'GET', path: `/authorized_payments/${segment(id)}`, schema: invoiceSchema });
		},
		async getPayment(id) {
			return await http.request({ method: 'GET', path: `/v1/payments/${segment(id)}`, schema: paymentSchema });
		},
		async listInvoices(subscriptionId, input = {}) {
			const parsed = parseInput(listInvoicesInputSchema, input, 'Invalid invoice search.');
			if (!parsed.ok) return parsed;
			const query = { limit: parsed.data.limit, offset: parsed.data.offset, preapproval_id: subscriptionId, sort: 'date_created:desc' };
			return await http.request({ method: 'GET', path: '/authorized_payments/search', query, schema: pageSchema(invoiceSchema) });
		},
	};
}
