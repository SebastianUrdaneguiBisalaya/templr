/**
 * Keyset (cursor) pagination shared by every growing list. Most lists go
 * newest first, ordered by `(timestamp, id)` descending, where the timestamp
 * is the list's own (`created_at`, or `updated_at` for the most recently
 * active first): {@link pageQuerySchema} and {@link toPage}. A list with its
 * own unique key (e.g. a version number) builds its query with
 * {@link cursorQuerySchema} and its page with {@link pageOf}. The cursor is opaque to clients:
 * base64url JSON of the last row's key. Server only.
 *
 * @example
 * ```ts
 * const filters = eq(documents.workspaceId, workspaceId);
 * const [rows, counted] = await Promise.all([
 * 	db
 * 		.select({ ...columns, cursorAt: cursorTimestamp(documents.createdAt) })
 * 		.from(documents)
 * 		.where(and(filters, query.cursor ? afterCursor(documents.createdAt, documents.id, query.cursor) : undefined))
 * 		.orderBy(desc(documents.createdAt), desc(documents.id))
 * 		.limit(query.limit + 1),
 * 	db.select({ total: count() }).from(documents).where(filters),
 * ]);
 * return toPage(rows, query.limit, countOf(counted));
 * ```
 *
 * @module
 */

import { asc, type Column, desc, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';

/** Items per page when the request sets no `limit`. */
export const DEFAULT_PAGE_LIMIT = 20;

/** The largest `limit` a request may ask for. */
export const MAX_PAGE_LIMIT = 100;

/** A PostgreSQL `timestamptz` as text, e.g. `2026-11-26 04:51:33.123456+00`; keeps the microseconds a `Date` would drop. */
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}(:?\d{2})?)$/;

/** The decoded `(timestamp, id)` cursor: the key of the last row of the previous page. */
export const pageCursorSchema = z.object({ at: z.string().regex(TIMESTAMP_PATTERN), id: z.uuid() });

/** The `(timestamp, id)` key of the last row of a page. */
export type PageCursor = z.infer<typeof pageCursorSchema>;

/** The key a cursor carries: plain JSON values. */
export type CursorKey = Readonly<Record<string, string | number>>;

/** Encodes a cursor as an opaque base64url string. */
export function encodeCursor(cursor: CursorKey): string {
	return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

/**
 * Decodes an opaque cursor with the list's cursor schema.
 *
 * @returns The key, or `null` when the cursor is malformed.
 */
export function decodeCursor<TSchema extends z.ZodType>(value: string, schema: TSchema): z.output<TSchema> | null {
	try {
		const parsed = schema.safeParse(JSON.parse(Buffer.from(value, 'base64url').toString('utf8')));
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}

/**
 * The `cursor` and `limit` search params of a list whose cursor follows
 * `schema`, with the cursor already decoded. Extend it with the list's own
 * filters (e.g. `q`).
 */
export function cursorQuerySchema<TSchema extends z.ZodType>(schema: TSchema) {
	return z.object({
		cursor: z
			.string()
			.transform((value, context) => {
				const cursor = decodeCursor(value, schema);
				if (cursor !== null) return cursor;
				context.issues.push({ code: 'custom', input: value, message: 'Invalid cursor.' });
				return z.NEVER;
			})
			.optional(),
		limit: z.coerce.number().int().min(1).max(MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT),
	});
}

/** The `cursor` and `limit` search params of a `(timestamp, id)` list. */
export const pageQuerySchema = cursorQuerySchema(pageCursorSchema);

/** The parsed `cursor` and `limit` of a request. */
export type PageQuery = z.output<typeof pageQuerySchema>;

/** The directions a `(timestamp, id)` list can go: newest first (`desc`) or oldest first (`asc`). */
export const SORT_ORDERS = ['desc', 'asc'] as const;

/** A direction of {@link SORT_ORDERS}. */
export type SortOrder = (typeof SORT_ORDERS)[number];

/** The `order` search param of a sortable list; newest first when missing. */
export const sortOrderSchema = z.enum(SORT_ORDERS).default('desc');

/**
 * The `cursor`, `limit` and `order` search params of a sortable
 * `(timestamp, id)` list. A cursor belongs to the order of the page that
 * returned it: send the same `order` with it.
 */
export const sortablePageQuerySchema = pageQuerySchema.extend({ order: sortOrderSchema });

/** The parsed `cursor`, `limit` and `order` of a request. */
export type SortablePageQuery = z.output<typeof sortablePageQuerySchema>;

/** One page of a list. */
export interface Page<T> {
	readonly items: readonly T[];
	/** The cursor of the next page; `null` on the last page. */
	readonly nextCursor: string | null;
	/** Items of the whole list with the same filters (e.g. `q`), across every page. */
	readonly total: number;
}

/** Selects a `timestamptz` column as text, so the cursor keeps its microseconds. */
export function cursorTimestamp(column: Column): SQL<string> {
	return sql<string>`${column}::text`;
}

/**
 * The rows after the cursor in `(at, id)` order; `at` is the list's ordering
 * timestamp. Descending by default; `asc` for lists going oldest first.
 */
export function afterCursor(at: Column, id: Column, cursor: PageCursor, order: SortOrder = 'desc'): SQL {
	const operator = sql.raw(order === 'asc' ? '>' : '<');
	return sql`(${at}, ${id}) ${operator} (${cursor.at}::timestamptz, ${cursor.id}::uuid)`;
}

/**
 * The `ORDER BY` of a `(timestamp, id)` list in `order`, matching {@link afterCursor}.
 *
 * @example
 * ```ts
 * db.select().from(documents).orderBy(...cursorOrder(documents.updatedAt, documents.id, query.order));
 * ```
 */
export function cursorOrder(at: Column, id: Column, order: SortOrder): [SQL, SQL] {
	return order === 'asc' ? [asc(at), asc(id)] : [desc(at), desc(id)];
}

/**
 * Builds a page from rows queried with `limit + 1`: the extra row only tells
 * whether a next page exists; the cursor is the key of the last item.
 *
 * @param keyOf - The cursor key of a row, e.g. `row => ({ version: row.version })`.
 * @param total - The count of the whole list (see {@link countOf}).
 */
export function pageOf<T>(rows: readonly T[], limit: number, keyOf: (row: T) => CursorKey, total: number): Page<T> {
	const last = rows[limit - 1];
	return { items: rows.slice(0, limit), nextCursor: rows.length > limit && last !== undefined ? encodeCursor(keyOf(last)) : null, total };
}

/**
 * Builds the page of a `(timestamp, id)` list from rows queried with
 * `limit + 1`. Each row carries its `id` and its `cursorAt` (from
 * {@link cursorTimestamp}), which is left out of the items.
 */
export function toPage<T extends { readonly cursorAt: string; readonly id: string }>(rows: readonly T[], limit: number, total: number): Page<Omit<T, 'cursorAt'>> {
	const page = pageOf(rows, limit, row => ({ at: row.cursorAt, id: row.id }), total);
	return { ...page, items: page.items.map(({ cursorAt: _, ...item }) => item) };
}

/** The `total` of a page from a `select({ total: count() })` query, run with the list's filters but not its cursor. */
export function countOf(rows: readonly { readonly total: number }[]): number {
	return rows[0]?.total ?? 0;
}

/** Escapes the `LIKE` wildcards (`%`, `_`) and the escape character, so a list's search text (`q`) matches literally. */
export function escapeLike(value: string): string {
	return value.replace(/[\\%_]/g, character => `\\${character}`);
}
