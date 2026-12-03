/**
 * Result types shared by every operation of the package.
 *
 * @module
 */

import type { MercadoPagoError } from './errors';

/** A successful operation carrying its data. */
export interface MercadoPagoSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link MercadoPagoError}. */
export interface MercadoPagoFailure {
	readonly data?: undefined;
	readonly error: MercadoPagoError;
	readonly ok: false;
}

/**
 * The outcome of every operation. Errors are always returned, never thrown, so
 * callers must check `ok` before reading `data`.
 */
export type MercadoPagoResult<T> = MercadoPagoSuccess<T> | MercadoPagoFailure;

/** Options accepted by every operation that writes to Mercado Pago. */
export interface WriteOptions {
	/**
	 * Sent as `X-Idempotency-Key`. Pass the same key when retrying the same
	 * operation so Mercado Pago applies it only once. Defaults to a random UUID.
	 */
	readonly idempotencyKey?: string;
}

/** One page of a search. */
export interface Page<T> {
	/** The maximum number of results requested. */
	readonly limit: number;
	/** How many results were skipped. */
	readonly offset: number;
	/** The results of this page. */
	readonly results: readonly T[];
	/** The total number of results. */
	readonly total: number;
}
