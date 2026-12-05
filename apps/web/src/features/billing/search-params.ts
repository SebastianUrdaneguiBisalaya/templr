/**
 * The search params of the subscription page: the payment whose receipt is
 * open, kept in sync with the URL by `nuqs`.
 *
 * @module
 */

import { parseAsString } from 'nuqs';

/** The id of the payment whose receipt dialog is open; absent while it is closed. */
export const receiptParam = parseAsString;

/** The name of the receipt search param, shared with the receipt links of the REST API. */
export { RECEIPT_PARAM } from '@templr/billing/payments/receipt-url';
