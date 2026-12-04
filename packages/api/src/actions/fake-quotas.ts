/**
 * A scripted quota service for the operations tests: records every check and
 * answers `quota_exceeded` for the checks it is told to fail.
 *
 * @module
 */

import type { AuditRetention, BillingResult, QuotaCaller, QuotaService } from '@templr/billing';
import { BillingError } from '@templr/billing/errors';

/** The checks of {@link QuotaService} that answer pass or `quota_exceeded`. */
export type QuotaCheck = Exclude<keyof QuotaService, 'auditRetention' | 'rateLimitCap' | 'reserveRender' | 'usage'>;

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
 * @param options - The checks that fail, the rate limit cap and the audit retention (both `null`, unlimited, by default).
 */
export function fakeQuotas(options: { readonly cap?: number | null; readonly exceeded?: readonly QuotaCheck[]; readonly retention?: AuditRetention | null } = {}) {
	const calls: QuotaCall[] = [];
	const exceeded = new Set(options.exceeded ?? []);
	const answer = (check: QuotaCheck): Promise<BillingResult<null>> =>
		Promise.resolve(exceeded.has(check) ? { error: new BillingError('quota_exceeded', `The plan does not allow more (${check}).`), ok: false } : { data: null, ok: true });

	const quotas: QuotaService = {
		auditRetention: (workspaceId, caller) => {
			calls.push({ caller, check: 'auditRetention', subject: workspaceId });
			return Promise.resolve({ data: options.retention ?? null, ok: true });
		},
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
		checkTransfer: (workspaceId, caller) => {
			calls.push({ caller, check: 'checkTransfer', subject: workspaceId });
			return answer('checkTransfer');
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
		usage: userId => {
			calls.push({ check: 'usage', subject: userId });
			const none = { limit: null, used: 0 };
			return Promise.resolve({ data: { ownedWorkspaces: [], renders: none, sharedWorkspaces: [], storageBytes: none, workspaces: none }, ok: true });
		},
	};
	return { calls, quotas };
}
