/**
 * A scripted quota service for the operations tests: records every check and
 * answers `quota_exceeded` for the checks it is told to fail.
 *
 * @module
 */

import type { BillingResult, QuotaCaller, QuotaService } from '@templr/billing';
import { BillingError } from '@templr/billing/errors';

/** The checks of {@link QuotaService} that answer pass or `quota_exceeded`. */
export type QuotaCheck = Exclude<keyof QuotaService, 'rateLimitCap' | 'reserveRender'>;

/** One recorded check: its name, the workspace or user it was made for, and the caller. */
export interface QuotaCall {
	readonly caller?: QuotaCaller & { readonly memberId?: string };
	readonly check: keyof QuotaService;
	readonly sizeBytes?: number;
	readonly subject: string;
}

/**
 * Creates the fake quotas.
 *
 * @param options - The checks that fail and the rate limit cap (`null`, unlimited, by default).
 */
export function fakeQuotas(options: { readonly cap?: number | null; readonly exceeded?: readonly QuotaCheck[] } = {}) {
	const calls: QuotaCall[] = [];
	const exceeded = new Set(options.exceeded ?? []);
	const answer = (check: QuotaCheck): Promise<BillingResult<null>> =>
		Promise.resolve(exceeded.has(check) ? { error: new BillingError('quota_exceeded', `The plan does not allow more (${check}).`), ok: false } : { data: null, ok: true });

	const quotas: QuotaService = {
		checkApiKey: (workspaceId, caller) => {
			calls.push({ caller, check: 'checkApiKey', subject: workspaceId });
			return answer('checkApiKey');
		},
		checkEditor: (workspaceId, caller) => {
			calls.push({ caller, check: 'checkEditor', subject: workspaceId });
			return answer('checkEditor');
		},
		checkStorage: (workspaceId, sizeBytes, caller) => {
			calls.push({ caller, check: 'checkStorage', sizeBytes, subject: workspaceId });
			return answer('checkStorage');
		},
		checkTemplate: (workspaceId, caller) => {
			calls.push({ caller, check: 'checkTemplate', subject: workspaceId });
			return answer('checkTemplate');
		},
		checkWorkspace: userId => {
			calls.push({ check: 'checkWorkspace', subject: userId });
			return answer('checkWorkspace');
		},
		rateLimitCap: (workspaceId, caller) => {
			calls.push({ caller, check: 'rateLimitCap', subject: workspaceId });
			return Promise.resolve({ data: options.cap ?? null, ok: true });
		},
		reserveRender: workspaceId => {
			calls.push({ check: 'reserveRender', subject: workspaceId });
			return Promise.resolve({ data: { release: () => Promise.resolve({ data: null, ok: true }) }, ok: true });
		},
	};
	return { calls, quotas };
}
