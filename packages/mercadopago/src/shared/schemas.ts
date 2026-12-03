/**
 * Schemas and helpers shared by the features.
 *
 * @module
 */

import { z } from 'zod';
import { failure, fromZodError, success } from '../errors';
import type { MercadoPagoResult, Page } from '../types';

/** The unit of a billing frequency. */
export const frequencyTypeSchema = z.enum(['days', 'months']);

/** An ISO 4217 currency code, e.g. `PEN` or `USD`. Mercado Pago only accepts the currencies of the seller's country. */
export const currencySchema = z
	.string()
	.trim()
	.toUpperCase()
	.regex(/^[A-Z]{3}$/, 'Use a three-letter ISO 4217 currency code, e.g. PEN or USD.');

/** A positive amount with at most two decimals. */
export const amountSchema = z
	.number()
	.positive()
	.refine(value => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Use at most two decimals.');

/** A Mercado Pago id: some endpoints return numbers, others strings. Always normalized to a string. */
export const idSchema = z.union([z.string().min(1), z.number()]).transform(String);

/** Search pagination accepted by the list operations. */
export const paginationSchema = z.object({
	/** The maximum number of results, from 1 to 100. Defaults to 20. */
	limit: z.int().min(1).max(100).default(20),
	/** How many results to skip. Defaults to 0. */
	offset: z.int().nonnegative().default(0),
});

/** The pagination accepted by list operations. */
export type Pagination = z.input<typeof paginationSchema>;

/**
 * Builds the schema of a Mercado Pago search response (`{ paging, results }`) as a {@link Page}.
 *
 * @param item - The schema of one result.
 */
export function pageSchema<Item extends z.ZodType>(item: Item) {
	return z
		.object({
			paging: z.object({ limit: z.number(), offset: z.number(), total: z.number() }),
			results: z.array(item),
		})
		.transform((page): Page<z.output<Item>> => ({ limit: page.paging.limit, offset: page.paging.offset, results: page.results, total: page.paging.total }));
}

/**
 * Validates the input of an operation, returning a `validation_error` when invalid.
 *
 * @param schema - The input schema.
 * @param input - The value to validate.
 * @param message - The summary of the error.
 */
export function parseInput<Schema extends z.ZodType>(schema: Schema, input: z.input<Schema>, message: string): MercadoPagoResult<z.output<Schema>> {
	const parsed = schema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure(fromZodError('validation_error', message, parsed.error));
}

/** Drops the `undefined` values of an object, so they are not sent to Mercado Pago. */
export function compact<T extends object>(value: T): Partial<T> {
	return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as Partial<T>; // Object.fromEntries loses the key types; the filter only removes entries.
}
