import { billingWebhookResponse } from '@templr/api';
import { after } from 'next/server';
import { billing } from '@/lib/billing/server';

/**
 * `POST /api/billing/webhook`: Mercado Pago notifications. Verified, re-fetched
 * and applied once by the packages; the receipts are sent after the response.
 * 404 when billing is not configured.
 */
export async function POST(request: Request): Promise<Response> {
	return await billingWebhookResponse(request, billing, after);
}
