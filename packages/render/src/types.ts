/**
 * Public result types of the `@templr/render` package.
 *
 * @module
 */

import type { RenderError } from './errors';

/** A successful operation carrying its data. */
export interface RenderSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link RenderError}. */
export interface RenderFailure {
	readonly data?: undefined;
	readonly error: RenderError;
	readonly ok: false;
}

/**
 * The outcome of every render operation. Errors are always returned, never
 * thrown, so callers must check `ok` before reading `data`.
 */
export type RenderResult<T> = RenderSuccess<T> | RenderFailure;
