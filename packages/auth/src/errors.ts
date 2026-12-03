/**
 * Error type and result helpers of the auth package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `unauthorized`: there is no valid session (401).
 * - `not_found`: the resource does not exist or the user is not a member (404).
 * - `forbidden`: the user is a member but their role lacks the permission (403).
 * - `validation_error`: the input is invalid (400).
 * - `conflict`: the action is not possible in the current state (409).
 * - `rate_limited`: the API key exceeded its rate limit (429).
 * - `database_error`: the database query failed.
 */
export type AuthErrorCode = 'unauthorized' | 'not_found' | 'forbidden' | 'validation_error' | 'conflict' | 'rate_limited' | 'database_error';

/** The single error type returned by the auth package. */
export class AuthError extends Error {
	override readonly name = 'AuthError';
	/** The error category. */
	readonly code: AuthErrorCode;
	/** For `rate_limited`: seconds until the caller may retry (`Retry-After`); otherwise `null`. */
	readonly retryAfterSeconds: number | null;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param cause - The underlying error, if any.
	 * @param retryAfterSeconds - For `rate_limited`: seconds until the caller may retry.
	 */
	constructor(code: AuthErrorCode, message: string, cause?: Error, retryAfterSeconds: number | null = null) {
		super(message, { cause });
		this.code = code;
		this.retryAfterSeconds = retryAfterSeconds;
	}
}

/** A successful operation carrying its data. */
export interface AuthSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link AuthError}. */
export interface AuthFailure {
	readonly data?: undefined;
	readonly error: AuthError;
	readonly ok: false;
}

/** The outcome of every auth operation; errors are returned, never thrown. */
export type AuthResult<T> = AuthSuccess<T> | AuthFailure;

export function success<T>(data: T): AuthSuccess<T> {
	return { data, ok: true };
}

export function failure(code: AuthErrorCode, message: string, cause?: Error, retryAfterSeconds?: number | null): AuthFailure {
	return { error: new AuthError(code, message, cause, retryAfterSeconds), ok: false };
}

/** Runs a database call, returning any thrown exception as a `database_error`. */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<AuthResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure('database_error', message, thrown instanceof Error ? thrown : new Error(message, { cause: thrown }));
	}
}
