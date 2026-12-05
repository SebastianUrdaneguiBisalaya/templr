/**
 * Paths of billing, without a locale prefix (the proxy serves them in the
 * user's locale).
 *
 * @module
 */

/** The checkout: a full page outside the dashboard to subscribe to a plan. */
export const CHECKOUT_PATH = '/billing';

/** The billing page of the dashboard: the subscription and the payment history. */
export { SUBSCRIPTION_PATH } from '@templr/billing/payments/receipt-url';
