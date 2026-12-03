/**
 * Error type and result helpers used across the templates package.
 *
 * @module
 */

import type { RenderError } from '@templr/render';
import type { z } from 'zod';
import type { TemplatesFailure, TemplatesResult, TemplatesSuccess } from './types';

/** A single issue reported by Zod. */
type ZodIssue = z.ZodError['issues'][number];

/**
 * Machine-readable error categories:
 *
 * - `invalid_document`: the template document is malformed or does not match the editor schema (400).
 * - `invalid_input`: any other input is invalid, e.g. an empty name (400).
 * - `not_found`: the template or workspace does not exist, or the caller cannot access it (404).
 * - `forbidden`: the caller is a member but their role lacks the permission (403).
 * - `conflict`: the change clashes with what exists, e.g. a variable key already in use (409).
 * - `render_failed`: the document is valid but could not be rendered to email HTML.
 * - `database_error`: the database query failed.
 */
export type TemplatesErrorCode = 'invalid_document' | 'invalid_input' | 'not_found' | 'forbidden' | 'conflict' | 'render_failed' | 'database_error';

/** Optional details attached to a {@link TemplatesError}. */
export interface TemplatesErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every validation problem found, one human-readable entry each. */
	readonly issues?: readonly string[];
}

/**
 * The single error type produced by the templates package.
 *
 * @example
 * ```ts
 * const result = await renderTemplate({ document });
 * if (!result.ok && result.error.code === 'invalid_document') {
 * 	console.error(result.error.issues);
 * }
 * ```
 */
export class TemplatesError extends Error {
	override readonly name = 'TemplatesError';
	/** The error category. */
	readonly code: TemplatesErrorCode;
	/** Every validation problem found. Empty for non-validation errors. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: TemplatesErrorCode, message: string, options: TemplatesErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/**
 * Wraps a value in a successful {@link TemplatesResult}.
 *
 * @param data - The operation's output.
 */
export function success<T>(data: T): TemplatesSuccess<T> {
	return { data, ok: true };
}

/**
 * Wraps an error in a failed {@link TemplatesResult}.
 *
 * @param error - The error describing the failure.
 */
export function failure(error: TemplatesError): TemplatesFailure {
	return { error, ok: false };
}

/**
 * Runs a database call, returning any thrown exception as a `database_error`.
 *
 * @param message - The error message when the call throws.
 * @param operation - The database call.
 */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<TemplatesResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(new TemplatesError('database_error', message, { cause: thrown instanceof Error ? thrown : new Error(message, { cause: thrown }) }));
	}
}

/**
 * Converts a Zod validation error into a {@link TemplatesError}, turning every
 * issue into a readable `path: message` entry. For unions, only the issues of
 * the closest matching branch are reported.
 *
 * @param code - The error category.
 * @param message - A human-readable summary.
 * @param error - The Zod error to convert.
 */
export function fromZodError(code: TemplatesErrorCode, message: string, error: z.ZodError): TemplatesError {
	return new TemplatesError(code, message, { cause: error, issues: describeIssues(error.issues, []) });
}

function describeIssues(issues: readonly ZodIssue[], parentPath: readonly PropertyKey[]): string[] {
	return issues.flatMap(issue => {
		const path = [...parentPath, ...issue.path];
		if (issue.code === 'invalid_union' && issue.errors.length > 0) {
			const closest = issue.errors.reduce((best, branch) => (branch.length < best.length ? branch : best));
			return describeIssues(closest, path);
		}
		return [path.length > 0 ? `${path.map(String).join('.')}: ${issue.message}` : issue.message];
	});
}

/**
 * Converts an error of `@templr/render` into a {@link TemplatesError} with the
 * same code, message and issues.
 *
 * @param error - The render error.
 */
export function fromRenderError(error: RenderError): TemplatesError {
	return new TemplatesError(error.code, error.message, { cause: error, issues: error.issues });
}
