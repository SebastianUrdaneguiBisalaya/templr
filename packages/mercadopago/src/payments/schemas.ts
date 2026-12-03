/**
 * Schemas of the recurring charges of a subscription (`/authorized_payments`)
 * and of the payments they produce (`/v1/payments`).
 *
 * @module
 */

import { z } from 'zod';
import { idSchema, paginationSchema } from '../shared/schemas';

/**
 * The status of a payment:
 *
 * - `approved`: the money was charged.
 * - `pending`, `in_process`, `authorized`: not resolved yet.
 * - `rejected`: the charge failed (insufficient funds, expired card...).
 * - `cancelled`: the payment was cancelled before being charged.
 * - `refunded`: the money was returned to the payer.
 * - `charged_back`: the payer disputed the charge with the card issuer and it was reversed.
 * - `in_mediation`: the payer opened a dispute that is not resolved yet.
 */
export const paymentStatusSchema = z
	.enum(['pending', 'approved', 'authorized', 'in_process', 'in_mediation', 'rejected', 'cancelled', 'canceled', 'refunded', 'charged_back'])
	.transform(status => (status === 'canceled' ? 'cancelled' : status));

/** The status of a payment. */
export type PaymentStatus = z.output<typeof paymentStatusSchema>;

/**
 * The status of an invoice (one scheduled charge of a subscription):
 *
 * - `scheduled`: waiting for its debit date.
 * - `recycling`: the charge was rejected and Mercado Pago will retry it (up to 4 retries within 10 days).
 * - `processed`: finished; its payment says whether it was approved or rejected after the last retry.
 * - `cancelled`: it will not be charged.
 */
export const invoiceStatusSchema = z.enum(['scheduled', 'recycling', 'processed', 'cancelled', 'canceled']).transform(status => (status === 'canceled' ? 'cancelled' : status));

/** The status of an invoice. */
export type InvoiceStatus = z.output<typeof invoiceStatusSchema>;

/** An invoice as returned by Mercado Pago, normalized. */
export const invoiceSchema = z
	.object({
		currency_id: z.string().nullish(),
		date_created: z.string().nullish(),
		debit_date: z.string().nullish(),
		external_reference: z.union([z.string(), z.number()]).nullish(),
		id: idSchema,
		last_modified: z.string().nullish(),
		payment: z
			.object({
				id: idSchema.nullish(),
				status: paymentStatusSchema.nullish(),
				status_detail: z.string().nullish(),
			})
			.nullish(),
		preapproval_id: z.string(),
		reason: z.string().nullish(),
		retry_attempt: z.number().nullish(),
		status: invoiceStatusSchema,
		transaction_amount: z.number().nullish(),
	})
	.transform(invoice => ({
		amount: invoice.transaction_amount ?? null,
		createdAt: invoice.date_created ?? null,
		currency: invoice.currency_id ?? null,
		debitDate: invoice.debit_date ?? null,
		externalReference: invoice.external_reference == null ? null : String(invoice.external_reference),
		id: invoice.id,
		payment: invoice.payment?.id ? { id: invoice.payment.id, status: invoice.payment.status ?? null, statusDetail: invoice.payment.status_detail ?? null } : null,
		retryAttempt: invoice.retry_attempt ?? 0,
		status: invoice.status,
		subscriptionId: invoice.preapproval_id,
		title: invoice.reason ?? null,
		updatedAt: invoice.last_modified ?? null,
	}));

/** One scheduled charge of a subscription, with the payment it produced. */
export type Invoice = z.output<typeof invoiceSchema>;

/** A payment as returned by Mercado Pago, normalized. */
export const paymentSchema = z
	.object({
		card: z.object({ last_four_digits: z.string().nullish() }).nullish(),
		currency_id: z.string(),
		date_approved: z.string().nullish(),
		date_created: z.string().nullish(),
		date_last_updated: z.string().nullish(),
		description: z.string().nullish(),
		external_reference: z.union([z.string(), z.number()]).nullish(),
		id: idSchema,
		payer: z.object({ email: z.string().nullish() }).nullish(),
		payment_method_id: z.string().nullish(),
		payment_type_id: z.string().nullish(),
		status: paymentStatusSchema,
		status_detail: z.string().nullish(),
		transaction_amount: z.number(),
		transaction_amount_refunded: z.number().nullish(),
	})
	.transform(payment => ({
		amount: payment.transaction_amount,
		amountRefunded: payment.transaction_amount_refunded ?? 0,
		approvedAt: payment.date_approved ?? null,
		cardLastFourDigits: payment.card?.last_four_digits ?? null,
		createdAt: payment.date_created ?? null,
		currency: payment.currency_id,
		description: payment.description ?? null,
		externalReference: payment.external_reference == null ? null : String(payment.external_reference),
		id: payment.id,
		payerEmail: payment.payer?.email ?? null,
		paymentMethodId: payment.payment_method_id ?? null,
		paymentTypeId: payment.payment_type_id ?? null,
		status: payment.status,
		statusDetail: payment.status_detail ?? null,
		updatedAt: payment.date_last_updated ?? null,
	}));

/** A payment. `paymentMethodId` is the card brand (e.g. `visa`); `statusDetail` explains rejections (e.g. `cc_rejected_insufficient_amount`). */
export type Payment = z.output<typeof paymentSchema>;

/** Schema of {@link ListInvoicesInput}. */
export const listInvoicesInputSchema = paginationSchema;

/** The pagination of `payments.listInvoices`. */
export type ListInvoicesInput = z.input<typeof listInvoicesInputSchema>;
