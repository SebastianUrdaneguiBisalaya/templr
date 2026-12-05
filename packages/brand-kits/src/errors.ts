/**
 * Error and result types of the brand kits package.
 *
 * @module
 */

import type { z } from 'zod';

/**
 * Machine-readable error categories:
 *
 * - `invalid_input`: the input is invalid, e.g. an empty name or a malformed color (400).
 * - `invalid_settings`: a stored brand kit no longer matches the schema (500).
 * - `not_found`: the brand kit or workspace does not exist, or the caller cannot access it (404).
 * - `forbidden`: the caller is a member but their role lacks the permission (403).
 * - `database_error`: the database query failed (500).
 */
export type BrandKitsErrorCode = 'invalid_input' | 'invalid_settings' | 'not_found' | 'forbidden' | 'database_error';

/** The single error type produced by the brand kits package. */
export class BrandKitsError extends Error {
	override readonly name = 'BrandKitsError';
	/** The error category. */
	readonly code: BrandKitsErrorCode;
	/** Every validation problem found. Empty for other errors. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - The underlying error and validation issues, if any.
	 */
	constructor(code: BrandKitsErrorCode, message: string, options: { readonly cause?: Error; readonly issues?: readonly string[] } = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** A failed operation carrying a typed {@link BrandKitsError}. */
export interface BrandKitsFailure {
	readonly data?: undefined;
	readonly error: BrandKitsError;
	readonly ok: false;
}

/** The outcome of every brand kits operation. Errors are returned, never thrown. */
export type BrandKitsResult<T> = { readonly data: T; readonly error?: undefined; readonly ok: true } | BrandKitsFailure;

/** Wraps a value in a successful {@link BrandKitsResult}. */
export function success<T>(data: T): BrandKitsResult<T> {
	return { data, ok: true };
}

/** Wraps an error in a failed {@link BrandKitsResult}. */
export function failure(error: BrandKitsError): BrandKitsFailure {
	return { error, ok: false };
}

/**
 * Converts a Zod validation error into a {@link BrandKitsError}, one
 * `path: message` issue per problem.
 *
 * @param code - The error category.
 * @param message - The error message.
 * @param error - The Zod error.
 */
export function fromZodError(code: BrandKitsErrorCode, message: string, error: z.ZodError): BrandKitsError {
	const issues = error.issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
	return new BrandKitsError(code, message, { cause: error, issues });
}

/**
 * Runs a database call, returning what it throws as a `database_error`.
 *
 * @param message - The error message when the call throws.
 * @param operation - The database call.
 */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<BrandKitsResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(new BrandKitsError('database_error', message, { cause: thrown instanceof Error ? thrown : new Error(message, { cause: thrown }) }));
	}
}
