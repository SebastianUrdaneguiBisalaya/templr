/**
 * Error type and result helpers of the platform templates package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `not_found`: no platform template is stored for the key.
 * - `invalid_template`: the stored document is not a valid template document.
 * - `invalid_input`: the values for the variables are invalid.
 * - `render_failed`: the template is valid but could not be rendered to email HTML.
 * - `database_error`: the database query failed.
 */
export type PlatformTemplatesErrorCode = 'not_found' | 'invalid_template' | 'invalid_input' | 'render_failed' | 'database_error';

/** Optional details attached to a {@link PlatformTemplatesError}. */
export interface PlatformTemplatesErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every validation problem found, one human-readable entry each. */
	readonly issues?: readonly string[];
}

/**
 * The single error type produced by the platform templates package.
 *
 * @example
 * ```ts
 * const email = await platformTemplates.render('auth.welcome', { name: 'Jane' });
 * if (!email.ok && email.error.code === 'not_found') console.info('No template yet.');
 * ```
 */
export class PlatformTemplatesError extends Error {
	override readonly name = 'PlatformTemplatesError';
	/** The error category. */
	readonly code: PlatformTemplatesErrorCode;
	/** Every validation problem found. Empty for non-validation errors. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: PlatformTemplatesErrorCode, message: string, options: PlatformTemplatesErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** A successful operation carrying its data. */
export interface PlatformTemplatesSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link PlatformTemplatesError}. */
export interface PlatformTemplatesFailure {
	readonly data?: undefined;
	readonly error: PlatformTemplatesError;
	readonly ok: false;
}

/**
 * The outcome of every platform templates operation. Errors are always
 * returned, never thrown, so callers must check `ok` before reading `data`.
 */
export type PlatformTemplatesResult<T> = PlatformTemplatesSuccess<T> | PlatformTemplatesFailure;

/**
 * Wraps a value in a successful {@link PlatformTemplatesResult}.
 *
 * @param data - The operation's output.
 */
export function success<T>(data: T): PlatformTemplatesSuccess<T> {
	return { data, ok: true };
}

/**
 * Wraps an error in a failed {@link PlatformTemplatesResult}.
 *
 * @param error - The error describing the failure.
 */
export function failure(error: PlatformTemplatesError): PlatformTemplatesFailure {
	return { error, ok: false };
}
