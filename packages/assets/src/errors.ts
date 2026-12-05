/**
 * Error and result types of the assets package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `invalid_input`: the content type, size or another input is invalid (400).
 * - `not_found`: the asset or workspace does not exist, or the caller cannot access it (404).
 * - `forbidden`: the caller is a member but their role cannot upload or delete (403).
 * - `conflict`: the change clashes with what exists, e.g. a folder name already in use (409).
 * - `upload_missing`: an upload was confirmed but the file is not in the bucket (409).
 * - `storage_not_configured`: the instance has no bucket configured (503).
 * - `storage_error`: the bucket rejected or failed a request (502).
 * - `database_error`: the database query failed (500).
 */
export type AssetsErrorCode = 'invalid_input' | 'not_found' | 'forbidden' | 'conflict' | 'upload_missing' | 'storage_not_configured' | 'storage_error' | 'database_error';

/** The single error type produced by the assets package. */
export class AssetsError extends Error {
	override readonly name = 'AssetsError';
	/** The error category. */
	readonly code: AssetsErrorCode;
	/** Every validation problem found. Empty for other errors. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - The underlying error and validation issues, if any.
	 */
	constructor(code: AssetsErrorCode, message: string, options: { readonly cause?: Error; readonly issues?: readonly string[] } = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** The outcome of every assets operation. Errors are returned, never thrown. */
export type AssetsResult<T> = { readonly data: T; readonly error?: undefined; readonly ok: true } | { readonly data?: undefined; readonly error: AssetsError; readonly ok: false };

/** Wraps a value in a successful {@link AssetsResult}. */
export function success<T>(data: T): AssetsResult<T> {
	return { data, ok: true };
}

/** Wraps an error in a failed {@link AssetsResult}. */
export function failure(code: AssetsErrorCode, message: string, cause?: Error): { readonly error: AssetsError; readonly ok: false } {
	return { error: new AssetsError(code, message, { cause }), ok: false };
}

/**
 * Runs a call that may throw, returning what it throws as an error of `code`.
 *
 * @param code - The error category when the call throws.
 * @param message - The error message when the call throws.
 * @param operation - The call.
 */
export async function attempt<T>(code: 'database_error' | 'storage_error', message: string, operation: () => Promise<T>): Promise<AssetsResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(code, message, thrown instanceof Error ? thrown : new Error(message, { cause: thrown }));
	}
}
