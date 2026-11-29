/**
 * Public result types of the `@templr/templates` package.
 *
 * @module
 */

import type { TemplatesError } from './errors';

/** A successful operation carrying its data. */
export interface TemplatesSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link TemplatesError}. */
export interface TemplatesFailure {
	readonly data?: undefined;
	readonly error: TemplatesError;
	readonly ok: false;
}

/**
 * The outcome of every templates operation. Errors are always returned, never
 * thrown, so callers must check `ok` before reading `data`.
 */
export type TemplatesResult<T> = TemplatesSuccess<T> | TemplatesFailure;
