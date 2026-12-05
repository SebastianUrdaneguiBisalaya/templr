'use server';

/**
 * Server Actions of billing. The card is tokenized in the browser by Mercado
 * Pago's code: only the card token reaches these actions, never the card
 * number or security code.
 *
 * @module
 */

import type { ActionResult } from '@templr/api';
import type { BillingSubscription, ReceiptDocument, SubscribeInput } from '@templr/billing';
import { billingForRequest } from './server';

/** Subscribes the signed-in user to a plan with a card token. */
export async function subscribeAction(input: SubscribeInput): Promise<ActionResult<BillingSubscription>> {
	return await billingForRequest.subscribe(input);
}

/** Cancels the signed-in user's subscription; it is never charged again. */
export async function cancelSubscriptionAction(): Promise<ActionResult<BillingSubscription>> {
	return await billingForRequest.cancel();
}

/** The receipt of one of the signed-in user's payments, as an HTML document. */
export async function paymentReceiptAction(paymentId: string): Promise<ActionResult<ReceiptDocument>> {
	return await billingForRequest.receipt(paymentId);
}
