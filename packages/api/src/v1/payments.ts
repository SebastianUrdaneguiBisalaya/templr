/**
 * The payments route of the REST API v1.
 *
 * @module
 */

import { requireApiKey } from '@templr/auth';
import { type BillingPayment, paymentReceiptUrl, readWorkspacePayments } from '@templr/billing';
import { z } from 'zod';
import { searchParamsOf } from '../http/draft';
import { errorResponse, invalidInputResponse } from '../http/responses';
import { apiRoute } from '../http/route';
import type { StaticRouteContext } from './context';
import { paymentListQuery } from './schemas';

/** A payment as the API sends it, before it is serialized to JSON; the `payment` response schema describes it. */
export type ApiPayment = Omit<BillingPayment, 'hasReceipt' | 'statusDetail'> & {
	/** The page of the app that opens the receipt, or `null` when the payment has none. */
	readonly receiptUrl: string | null;
};

/**
 * A payment as the API sends it: without its internal fields, with the link
 * to its receipt in the app.
 *
 * @param item - A payment of the workspace owner.
 * @param appUrl - The public base URL of the app.
 */
export function toApiPayment({ hasReceipt, statusDetail: _, ...item }: BillingPayment, appUrl: string): ApiPayment {
	return { ...item, receiptUrl: hasReceipt ? paymentReceiptUrl(appUrl, item.id) : null };
}

/**
 * `GET /api/v1/payments?cursor&limit`: lists the payments of the
 * subscription of the API key's workspace owner, newest first, each with the
 * link to its receipt in the app. Requires a key with the `billing` grant,
 * which only the owner can give.
 */
export const listPayments = apiRoute('/api/v1/payments', async (request: Request, _context: StaticRouteContext, log) => {
	const access = await requireApiKey(request.headers, { billing: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	const { workspaceId } = access.data;
	log.workspaceId = workspaceId;

	const query = paymentListQuery.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	// Failures are thrown: `apiRoute` logs them and answers `500 internal_error`.
	// `@templr/auth` already requires `BETTER_AUTH_URL` to start.
	const appUrl = z.url().parse(process.env.BETTER_AUTH_URL);
	const page = await readWorkspacePayments(workspaceId, query.data);
	if (!page.ok) throw page.error;
	return Response.json({ ...page.data, items: page.data.items.map(item => toApiPayment(item, appUrl)) });
});
