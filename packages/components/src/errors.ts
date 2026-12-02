/**
 * Error and result types of the components package.
 *
 * @module
 */

import type { z } from 'zod';

/**
 * Machine-readable error categories:
 *
 * - `invalid_document`: the component document is malformed, or contains another component (400).
 * - `invalid_input`: any other input is invalid, e.g. an empty name (400).
 * - `not_found`: the component or workspace does not exist, or the caller cannot access it (404).
 * - `forbidden`: the caller is a member but their role lacks the permission (403).
 * - `render_failed`: the component could not be rendered to email HTML (500).
 * - `database_error`: the database query failed (500).
 */
export type ComponentsErrorCode = 'invalid_document' | 'invalid_input' | 'not_found' | 'forbidden' | 'render_failed' | 'database_error';

/** The single error type produced by the components package. */
export class ComponentsError extends Error {
	override readonly name = 'ComponentsError';
	/** The error category. */
	readonly code: ComponentsErrorCode;
	/** Every validation problem found. Empty for other errors. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - The underlying error and validation issues, if any.
	 */
	constructor(code: ComponentsErrorCode, message: string, options: { readonly cause?: Error; readonly issues?: readonly string[] } = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** A failed operation carrying a typed {@link ComponentsError}. */
export interface ComponentsFailure {
	readonly data?: undefined;
	readonly error: ComponentsError;
	readonly ok: false;
}

/** The outcome of every components operation. Errors are returned, never thrown. */
export type ComponentsResult<T> = { readonly data: T; readonly error?: undefined; readonly ok: true } | ComponentsFailure;

/** Wraps a value in a successful {@link ComponentsResult}. */
export function success<T>(data: T): ComponentsResult<T> {
	return { data, ok: true };
}

/** Wraps an error in a failed {@link ComponentsResult}. */
export function failure(error: ComponentsError): ComponentsFailure {
	return { error, ok: false };
}

/**
 * Converts a Zod validation error into a {@link ComponentsError}, one
 * `path: message` issue per problem.
 *
 * @param code - The error category.
 * @param message - The error message.
 * @param error - The Zod error.
 */
export function fromZodError(code: ComponentsErrorCode, message: string, error: z.ZodError): ComponentsError {
	const issues = error.issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
	return new ComponentsError(code, message, { cause: error, issues });
}

/**
 * Runs a database call, returning what it throws as a `database_error`.
 *
 * @param message - The error message when the call throws.
 * @param operation - The database call.
 */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<ComponentsResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(new ComponentsError('database_error', message, { cause: thrown instanceof Error ? thrown : new Error(message, { cause: thrown }) }));
	}
}
