/**
 * Billing wired to the request: the billing of the instance (or `null`
 * without Mercado Pago), the user from the Better Auth session and the page
 * refresh of `next/cache`. Server only: used by the Server Actions
 * (`actions.ts`), the billing page, the webhook route and the subscription
 * guard of the dashboard and of the workspace operations.
 *
 * @module
 */

import { billingOperations, requireAccess } from '@templr/api';
import { accessFor, configuredQuotas, createBilling } from '@templr/billing';
import { logger } from '@templr/logging';
import { refresh } from 'next/cache';
import { cache } from 'react';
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
	quotas: configuredQuotas,
	receipts: billing?.receiptDocuments ?? null,
	refresh,
});

/**
 * Whether the user may use the cloud, read once per request: always without
 * billing; with it, their own plan or the plan of the owner of a workspace
 * they belong to.
 */
export const hasAccess = cache((userId: string) => accessFor(billing?.tiers ?? null, userId));

/**
 * The signed-in user's id for the workspace operations (templates,
 * components, assets, API keys, audit log): `forbidden` for a user without
 * access, so a user who has not paid can only reach billing.
 */
export const currentEntitledUserId = requireAccess(currentUserId, hasAccess);
