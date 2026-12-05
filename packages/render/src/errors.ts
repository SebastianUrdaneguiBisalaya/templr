/**
 * Error type and result helpers used across the render package.
 *
 * @module
 */

import type { z } from 'zod';
import type { RenderFailure, RenderSuccess } from './types';

/** A single issue reported by Zod. */
type ZodIssue = z.ZodError['issues'][number];

/**
 * Machine-readable error categories:
 *
 * - `invalid_document`: the template document is malformed or does not match the editor schema.
 * - `invalid_input`: any other input is invalid, e.g. placeholder values that are not text.
 * - `render_failed`: the document is valid but could not be rendered to email HTML.
 */
export type RenderErrorCode = 'invalid_document' | 'invalid_input' | 'render_failed';

/** Optional details attached to a {@link RenderError}. */
export interface RenderErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every validation problem found, one human-readable entry each. */
	readonly issues?: readonly string[];
}

/**
 * The single error type produced by the render package.
 *
 * @example
 * ```ts
 * const result = await renderTemplate({ document });
 * if (!result.ok && result.error.code === 'invalid_document') {
 * 	console.error(result.error.issues);
 * }
 * ```
 */
export class RenderError extends Error {
	override readonly name = 'RenderError';
	/** The error category. */
	readonly code: RenderErrorCode;
	/** Every validation problem found. Empty for non-validation errors. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: RenderErrorCode, message: string, options: RenderErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/**
 * Wraps a value in a successful {@link RenderResult}.
 *
 * @param data - The operation's output.
 */
export function success<T>(data: T): RenderSuccess<T> {
	return { data, ok: true };
}

/**
 * Wraps an error in a failed {@link RenderResult}.
 *
 * @param error - The error describing the failure.
 */
export function failure(error: RenderError): RenderFailure {
	return { error, ok: false };
}

/**
 * Converts a Zod validation error into a {@link RenderError}, turning every
 * issue into a readable `path: message` entry. For unions, only the issues of
 * the closest matching branch are reported.
 *
 * @param code - The error category.
 * @param message - A human-readable summary.
 * @param error - The Zod error to convert.
 * @param formatPath - Writes the path of an issue; by default, its keys joined with `.`.
 */
export function fromZodError(code: RenderErrorCode, message: string, error: z.ZodError, formatPath: (path: readonly PropertyKey[]) => string = joinPath): RenderError {
	return new RenderError(code, message, { cause: error, issues: describeIssues(error.issues, [], formatPath) });
}

/** The keys of a path joined with `.`, e.g. `content.0.attrs`. */
function joinPath(path: readonly PropertyKey[]): string {
	return path.map(String).join('.');
}

function describeIssues(issues: readonly ZodIssue[], parentPath: readonly PropertyKey[], formatPath: (path: readonly PropertyKey[]) => string): string[] {
	return issues.flatMap(issue => {
		const path = [...parentPath, ...issue.path];
		if (issue.code === 'invalid_union' && issue.errors.length > 0) {
			const closest = issue.errors.reduce((best, branch) => (branch.length < best.length ? branch : best));
			return describeIssues(closest, path, formatPath);
		}
		return [path.length > 0 ? `${formatPath(path)}: ${issue.message}` : issue.message];
	});
}
