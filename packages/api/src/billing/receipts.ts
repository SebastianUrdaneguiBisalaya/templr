/**
 * Response of the receipts schedule (`/api/billing/receipts`): Vercel Cron
 * Jobs call it to send the receipts that are due, retrying the failed ones.
 * It authenticates with `Authorization: Bearer <CRON_SECRET>`.
 *
 * @module
 */

import { timingSafeEqual } from 'node:crypto';
import type { BillingConfig, ReceiptOutbox } from '@templr/billing';
import { logger } from '@templr/logging';

/** The billing the receipts schedule needs. */
export interface BillingReceiptsDeps {
	readonly config: Pick<BillingConfig, 'cronSecret'>;
	readonly receipts: Pick<ReceiptOutbox, 'sendDue'>;
}

const log = logger.child({ module: 'billing-receipts' });

const headers = { 'Cache-Control': 'no-store' };

/**
 * Sends the due receipts and answers:
 *
 * - 404 when billing is not configured (`billing` is `null`).
 * - 401 when `CRON_SECRET` is not set or the bearer token does not match it.
 * - 500 when the receipts could not be read.
 * - 200 with how many receipts were sent, will be retried and failed for good.
 *
 * @param request - The incoming request.
 * @param billing - The billing of the instance, or `null`.
 */
export async function billingReceiptsResponse(request: Request, billing: BillingReceiptsDeps | null): Promise<Response> {
	if (!billing) return new Response(null, { headers, status: 404 });
	if (!isAuthorized(request, billing.config.cronSecret)) return new Response(null, { headers, status: 401 });

	const sent = await billing.receipts.sendDue();
	if (!sent.ok) {
		log.error({ code: sent.error.code, err: sent.error }, 'Receipts could not be sent');
		return new Response(null, { headers, status: 500 });
	}
	if (sent.data.retrying > 0 || sent.data.failed > 0) log.warn(sent.data, 'Some receipts could not be sent');
	return Response.json(sent.data, { headers });
}

/** Whether the request carries `Bearer <secret>`, compared in constant time. */
function isAuthorized(request: Request, secret: string | null): boolean {
	if (!secret) return false;
	const given = Buffer.from(request.headers.get('authorization') ?? '');
	const expected = Buffer.from(`Bearer ${secret}`);
	return given.length === expected.length && timingSafeEqual(given, expected);
}
