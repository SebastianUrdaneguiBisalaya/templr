/**
 * Response of the public tiers (`/api/billing/tiers`): the tiers sold in the
 * cloud with their monthly and annual price and their quotas, for the
 * landing page. Public: no session or API key, and nothing about any user.
 *
 * @module
 */

import type { TierService } from '@templr/billing';
import { logger } from '@templr/logging';

/** The billing the public tiers need. */
export interface BillingTiersDeps {
	readonly tiers: Pick<TierService, 'list'>;
}

const log = logger.child({ module: 'billing-tiers' });

/** Shared caches may keep the list for 5 minutes, and serve it stale for a day while they refresh it. */
const CACHE_CONTROL = 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';

/**
 * Lists the tiers and answers:
 *
 * - 404 when billing is not configured (`billing` is `null`): a self-hosted instance sells nothing.
 * - 500 when the tiers could not be read.
 * - 200 with `{ tiers }`.
 *
 * @param billing - The billing of the instance, or `null`.
 */
export async function billingTiersResponse(billing: BillingTiersDeps | null): Promise<Response> {
	if (!billing) return new Response(null, { headers: { 'Cache-Control': 'no-store' }, status: 404 });
	const tiers = await billing.tiers.list();
	if (!tiers.ok) {
		log.error({ code: tiers.error.code, err: tiers.error }, 'Tiers could not be read');
		return new Response(null, { headers: { 'Cache-Control': 'no-store' }, status: 500 });
	}
	return Response.json({ tiers: tiers.data }, { headers: { 'Cache-Control': CACHE_CONTROL } });
}
