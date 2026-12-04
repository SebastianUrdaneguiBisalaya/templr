import { billingTiersResponse } from '@templr/api';
import { connection } from 'next/server';
import { billing } from '@/lib/billing/server';

/**
 * `GET /api/billing/tiers`: the tiers sold in the cloud with their monthly
 * and annual price and their quotas, for the landing page. Public. 404 when
 * billing is not configured. Waits for a request first, so it is read on
 * every request (behind the shared cache), never prerendered at build.
 */
export async function GET(): Promise<Response> {
	await connection();
	return await billingTiersResponse(billing);
}
