import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import * as app from './index';
import { LIVE_VIEW_PREFIX, SOFT_DELETE_TABLES } from './soft-delete';
import * as tables from './tables';

/** The Drizzle tables exported by a schema module. */
function tablesOf(schema: object): PgTable[] {
	return Object.values(schema).filter(value => value instanceof PgTable);
}

const physical = new Map(tablesOf(tables).map(table => [getTableConfig(table).name, getTableConfig(table)]));
const exported = new Map(tablesOf(app).map(table => [getTableConfig(table).name, getTableConfig(table)]));

const migrationsFolder = resolve(import.meta.dir, '../../migrations');
const migrations = readdirSync(migrationsFolder)
	.filter(file => file.endsWith('.sql'))
	.sort()
	.map(file => ({ file, sql: readFileSync(resolve(migrationsFolder, file), 'utf8') }));

describe('soft delete', () => {
	test('exactly the soft-deletable tables have a deleted_at column', () => {
		const withDeletedAt = [...physical.values()].filter(table => table.columns.some(column => column.name === 'deleted_at')).map(table => table.name);
		expect(withDeletedAt.sort()).toEqual([...SOFT_DELETE_TABLES].sort());
	});

	test.each([...SOFT_DELETE_TABLES])('the app schema exports %s only as its live view, with the same columns', name => {
		expect(exported.has(name)).toBe(false);
		const live = exported.get(`${LIVE_VIEW_PREFIX}${name}`);
		const table = physical.get(name);
		const columns = (table?.columns ?? []).map(column => column.name).filter(column => column !== 'deleted_at');
		expect(live?.columns.map(column => column.name).sort()).toEqual(columns.sort());
	});

	test('the app schema exports every other table as it is', () => {
		const others = [...physical.keys()].filter(name => !SOFT_DELETE_TABLES.some(soft => soft === name));
		for (const name of others) expect(exported.has(name)).toBe(true);
	});

	test.each([...SOFT_DELETE_TABLES])('a migration re-creates the view of %s after every column change', name => {
		const creates = `templr_create_live_view('${name}')`;
		const first = migrations.findIndex(migration => migration.sql.includes(creates));
		expect(first).toBeGreaterThanOrEqual(0);
		const columnChange = new RegExp(`ALTER TABLE "${name}" (ADD|DROP|ALTER) COLUMN`);
		const stale = migrations.slice(first + 1).filter(migration => columnChange.test(migration.sql) && !migration.sql.includes(creates));
		expect(stale.map(migration => migration.file)).toEqual([]);
	});
});
