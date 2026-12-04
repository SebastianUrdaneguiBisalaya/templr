/**
 * Runs a quota check of `@templr/billing` before an operation that creates
 * something. Without billing (self-hosted) there are no quotas and the
 * operation runs directly.
 *
 * @module
 */

import type { BillingResult } from '@templr/billing';
import type { PackageResult } from './run';

/**
 * Runs `operation` only if `check` passes; a failed check (`quota_exceeded`,
 * or `database_error` when the usage cannot be read) is returned instead.
 *
 * @param check - The quota check, or `null` when nothing is limited.
 * @param operation - The operation to run within the quota.
 */
export async function withinQuota<T>(check: (() => Promise<BillingResult<null>>) | null, operation: () => Promise<PackageResult<T>>): Promise<PackageResult<T>> {
	if (check) {
		const checked = await check();
		if (!checked.ok) return checked;
	}
	return await operation();
}
