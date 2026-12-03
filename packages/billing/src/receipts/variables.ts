/**
 * The receipt of an approved payment: who it goes to and the values of the
 * `billing.receipt` platform template, taken from the payment Mercado Pago
 * confirmed. Pure, so it is tested without a database.
 *
 * @module
 */

import type { billingReceipts } from '@templr/database/schema';
import type { PlatformTemplateValues } from '@templr/platform-templates';
import { z } from 'zod';
import type { BillingPaymentRow, BillingPlanRow, BillingSubscriptionRow } from '../manage/schemas';

/** The values of the `billing.receipt` platform template. */
export type ReceiptVariables = PlatformTemplateValues<'billing.receipt'>;

/** The stored values of a receipt, read back from the database. */
export const receiptVariablesSchema = z
	.object({
		amount: z.string(),
		billing_period: z.string(),
		card_brand: z.string(),
		card_last_four: z.string(),
		currency: z.string(),
		date: z.string(),
		payer_email: z.string(),
		payment_id: z.string(),
		plan: z.string(),
	})
	.readonly() satisfies z.ZodType<ReceiptVariables>;

/** The values of a new receipt row. */
export type NewReceipt = Pick<typeof billingReceipts.$inferInsert, 'mercadopagoPaymentId' | 'paymentId' | 'recipient'> & { readonly variables: ReceiptVariables };

/** What a receipt is built from. */
export interface ReceiptSource {
	/** When the payment is not dated, the date shown. */
	readonly now: Date;
	/** The payer email Mercado Pago reports for the payment, if any. */
	readonly payerEmail: string | null;
	/** The stored payment, approved. */
	readonly payment: BillingPaymentRow;
	/** The plan of the subscription, if known. */
	readonly plan: BillingPlanRow | null;
	/** The subscription the payment belongs to, if known. */
	readonly subscription: BillingSubscriptionRow | null;
}

/**
 * Builds the receipt of an approved payment. It goes to the email the payer
 * subscribed with, else to the one Mercado Pago reports.
 *
 * @param source - The payment and what it belongs to.
 * @returns The receipt, or `null` when there is no email to send it to.
 */
export function receiptFor(source: ReceiptSource): NewReceipt | null {
	const { payment, plan, subscription } = source;
	const recipient = (subscription?.payerEmail ?? source.payerEmail)?.trim();
	if (!recipient) return null;

	const frequency = subscription?.frequency ?? plan?.frequency ?? null;
	const frequencyType = subscription?.frequencyType ?? plan?.frequencyType ?? null;
	return {
		mercadopagoPaymentId: payment.mercadopagoPaymentId,
		paymentId: payment.id,
		recipient,
		variables: {
			amount: payment.amount.toFixed(2),
			billing_period: frequency !== null && frequencyType !== null ? billingPeriodOf(frequency, frequencyType) : '',
			card_brand: payment.paymentMethodId ?? '',
			card_last_four: payment.cardLastFourDigits ?? '',
			currency: payment.currency,
			date: (payment.paidAt ?? source.now).toUTCString(),
			payer_email: recipient,
			payment_id: payment.mercadopagoPaymentId,
			plan: plan?.name ?? '',
		},
	};
}

/**
 * Describes how often a subscription is charged, e.g. `Monthly` or `Every 3 months`.
 *
 * @param frequency - How many units between charges.
 * @param frequencyType - The unit.
 */
export function billingPeriodOf(frequency: number, frequencyType: BillingPlanRow['frequencyType']): string {
	if (frequency === 1) return frequencyType === 'months' ? 'Monthly' : 'Daily';
	return `Every ${frequency} ${frequencyType}`;
}

/**
 * The plain-text receipt sent while no `billing.receipt` platform template is stored.
 *
 * @param variables - The values of the receipt.
 */
export function receiptFallback(variables: ReceiptVariables): { readonly subject: string; readonly text: string } {
	const card = [variables.card_brand, variables.card_last_four ? `ending in ${variables.card_last_four}` : ''].filter(Boolean).join(' ');
	const details = [
		`Payment ID: ${variables.payment_id}`,
		`Date: ${variables.date}`,
		`Amount: ${variables.amount} ${variables.currency}`,
		...(variables.plan ? [`Plan: ${variables.plan}`] : []),
		...(variables.billing_period ? [`Billing period: ${variables.billing_period}`] : []),
		...(card ? [`Card: ${card}`] : []),
		`Payer: ${variables.payer_email}`,
	];
	const text = ['Thanks for your payment.', '', ...details, '', 'This is the proof of your Mercado Pago payment.'].join('\n');
	return { subject: `Your Templr receipt for payment ${variables.payment_id}`, text };
}
