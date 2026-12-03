/**
 * Billing wired to the request: the billing of the instance (or `null`
 * without Mercado Pago), the user from the Better Auth session and the page
 * refresh of `next/cache`. Server only: used by the Server Actions
 * (`actions.ts`), the billing page and the webhook route.
 *
 * @module
 */

import { billingOperations } from '@templr/api';
import { createBilling } from '@templr/billing';
import { logger } from '@templr/logging';
import { refresh } from 'next/cache';
import { currentUserId } from '../session';

const created = createBilling();
if (!created.ok) logger.child({ module: 'billing' }).error({ err: created.error, issues: created.error.issues }, 'Billing is disabled: invalid Mercado Pago configuration');

/** The billing of the instance; `null` when Mercado Pago is not configured (or misconfigured). */
export const billing = created.ok ? created.data : null;

/** Whether billing exists on this instance: the page, the navigation and the webhook depend on it. */
export const billingEnabled = billing !== null;

/** The billing operations for the current request. */
export const billingForRequest = billingOperations({
	billing: billing?.service ?? null,
	currentUser: currentUserId,
	refresh,
});
