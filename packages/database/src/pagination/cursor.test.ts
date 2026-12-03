import { describe, expect, test } from 'bun:test';
import { PgDialect } from 'drizzle-orm/pg-core';
import { templates } from '../schema';
import { afterCursor, cursorOrder, encodeCursor, sortablePageQuerySchema } from './cursor';

const dialect = new PgDialect();
const cursor = { at: '2026-12-03 10:00:00.123456+00', id: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f' };

describe('sortablePageQuerySchema', () => {
	test('goes newest first when no order is given', () => {
		expect(sortablePageQuerySchema.parse({}).order).toBe('desc');
	});

	test('accepts both orders with a cursor', () => {
		const parsed = sortablePageQuerySchema.parse({ cursor: encodeCursor(cursor), order: 'asc' });

		expect(parsed.order).toBe('asc');
		expect(parsed.cursor).toEqual(cursor);
	});

	test('rejects an unknown order', () => {
		expect(sortablePageQuerySchema.safeParse({ order: 'newest' }).success).toBe(false);
	});
});

describe('afterCursor', () => {
	test('takes the older rows when going newest first', () => {
		expect(dialect.sqlToQuery(afterCursor(templates.updatedAt, templates.id, cursor)).sql).toContain(') < (');
	});

	test('takes the newer rows when going oldest first', () => {
		expect(dialect.sqlToQuery(afterCursor(templates.updatedAt, templates.id, cursor, 'asc')).sql).toContain(') > (');
	});
});

describe('cursorOrder', () => {
	test('orders by timestamp then id in the same direction', () => {
		const render = (order: 'asc' | 'desc') => cursorOrder(templates.updatedAt, templates.id, order).map(part => dialect.sqlToQuery(part).sql);

		expect(render('desc')).toEqual(['"live_templates"."updated_at" desc', '"live_templates"."id" desc']);
		expect(render('asc')).toEqual(['"live_templates"."updated_at" asc', '"live_templates"."id" asc']);
	});
});
