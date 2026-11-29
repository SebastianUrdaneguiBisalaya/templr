/**
 * Helpers shared by the providers.
 *
 * @module
 */

import { failure, MailingError, type MailingErrorCode } from '../errors';
import type { MailingFailure, ProviderName } from '../types';

/** Maps an HTTP status code returned by a provider API to a {@link MailingErrorCode}. */
export function codeOfStatus(status: number | null): MailingErrorCode {
	if (status === 401 || status === 403) return 'unauthorized';
	if (status === 404) return 'not_found';
	if (status === 429) return 'rate_limited';
	if (status === 400 || status === 422) return 'validation_error';
	return 'transport_error';
}

/**
 * A failure for an exception thrown while talking to the provider (network, SDK...).
 *
 * @example
 * ```ts
 * catch (thrown) {
 * 	return unexpectedFailure('smtp', thrown instanceof Error ? thrown : new Error('Unexpected mailing failure.', { cause: thrown }));
 * }
 * ```
 */
export function unexpectedFailure(provider: ProviderName, cause: Error, code: MailingErrorCode = 'transport_error'): MailingFailure {
	return failure(new MailingError(code, cause.message || 'Unexpected mailing failure.', { cause, provider }));
}
