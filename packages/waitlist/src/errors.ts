/**
 * The error type and result of the waitlist package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `validation_error`: the sign-up is invalid.
 * - `rate_limited`: too many sign-ups from the same caller; retry later.
 * - `invalid_configuration`: the configuration is missing or invalid.
 * - `unauthorized`: Google rejected the service account, or it cannot edit the sheet.
 * - `transport_error`: any other Google or network failure.
 */
export type WaitlistErrorCode = 'validation_error' | 'rate_limited' | 'invalid_configuration' | 'unauthorized' | 'transport_error';

/** The single error type of the waitlist package. */
export class WaitlistError extends Error {
	override readonly name = 'WaitlistError';
	/** The error category. */
	readonly code: WaitlistErrorCode;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param cause - The underlying error, if any.
	 */
	constructor(code: WaitlistErrorCode, message: string, cause?: Error) {
		super(message, { cause });
		this.code = code;
	}
}

/** What the public functions of the package return. */
export type WaitlistResult<T> = { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: WaitlistError };

/**
 * Wraps a value in a successful {@link WaitlistResult}.
 *
 * @param data - The output of the operation.
 */
export function success<T>(data: T): WaitlistResult<T> {
	return { data, ok: true };
}

/**
 * Builds a failed {@link WaitlistResult}.
 *
 * @param code - The error category.
 * @param message - A human-readable description.
 * @param cause - The underlying error, if any.
 */
export function failure<T>(code: WaitlistErrorCode, message: string, cause?: Error): WaitlistResult<T> {
	return { error: new WaitlistError(code, message, cause), ok: false };
}
