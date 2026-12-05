/**
 * `@templr/billing/payments/receipt-url`: where the app shows the receipt of
 * a payment, a dialog of the subscription page where the user can print it as
 * PDF. Pure: safe to import in Client Components.
 *
 * @module
 */

/** The subscription page of the app, without a locale prefix (the proxy serves it in the user's locale). */
export const SUBSCRIPTION_PATH = '/subscription';

/** The search param of the subscription page with the id of the payment whose receipt dialog is open. */
export const RECEIPT_PARAM = 'receipt';

/**
 * The link that opens the receipt dialog of a payment.
 *
 * @param baseUrl - The public base URL of the app (`BETTER_AUTH_URL`).
 * @param paymentId - The id of the payment in Templr.
 *
 * @example
 * ```ts
 * paymentReceiptUrl('https://app.templr.dev', id); // 'https://app.templr.dev/subscription?receipt=<id>'
 * ```
 */
export function paymentReceiptUrl(baseUrl: string, paymentId: string): string {
	const url = new URL(SUBSCRIPTION_PATH, baseUrl);
	url.searchParams.set(RECEIPT_PARAM, paymentId);
	return url.toString();
}
