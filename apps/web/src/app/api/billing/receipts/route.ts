import { billingReceiptsResponse } from '@templr/api';
import { billing } from '@/lib/billing/server';

/**
 * `GET /api/billing/receipts`: called by Vercel Cron Jobs (`vercel.json`) with
 * `Authorization: Bearer <CRON_SECRET>` to send the due receipts and retry the
 * failed ones. 404 when billing is not configured.
 */
export async function GET(request: Request): Promise<Response> {
	return await billingReceiptsResponse(request, billing);
}
