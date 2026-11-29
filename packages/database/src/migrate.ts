/**
 * Applies pending Drizzle migrations from `packages/database/migrations`.
 * Used at deploy time (the `migrate` service of Docker Compose) and in
 * development containers; run it with `bun src/migrate.ts`.
 *
 * @module
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './index';

const migrationsFolder = resolve(import.meta.dir, '../migrations');
const journal = resolve(migrationsFolder, 'meta/_journal.json');

try {
	if (existsSync(journal)) {
		await migrate(db, { migrationsFolder });
		console.info('[database] Migrations applied.');
	} else {
		console.info('[database] No migrations to apply.');
	}
} catch (thrown) {
	console.error('[database] Failed to apply migrations:', thrown);
	process.exitCode = 1;
} finally {
	await pool.end();
}
