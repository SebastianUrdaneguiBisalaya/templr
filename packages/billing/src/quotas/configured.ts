/**
 * The quotas of this instance, created from the environment: they exist only
 * when billing is enabled (Mercado Pago configured, or misconfigured, as
 * `createBilling` sees it). Self-hosted instances get `null`: nothing is limited.
 *
 * @module
 */

import { type BillingEnvironment, billingConfigFromEnv } from '../config/env';
import { databaseTierRepository } from '../tiers/repository';
import { tierService } from '../tiers/service';
import { databaseQuotaRepository } from './repository';
import { type QuotaService, quotaService } from './service';

/**
 * Creates the quotas of the instance: `null` when billing is not configured
 * or is misconfigured (then billing is disabled too).
 *
 * @param source - The environment, `process.env` by default.
 */
export function createQuotas(source: BillingEnvironment = process.env): QuotaService | null {
	const config = billingConfigFromEnv(source);
	if (!config.ok || !config.data) return null;
	const now = () => new Date();
	const tiers = tierService({ now, repository: databaseTierRepository });
	return quotaService({ entitlement: tiers.entitlement, now, repository: databaseQuotaRepository });
}

/** The quotas of this instance, or `null` when billing is not enabled. */
export const configuredQuotas: QuotaService | null = createQuotas();
