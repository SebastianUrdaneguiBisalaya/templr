/**
 * Applies pending Drizzle migrations from `packages/database/migrations`.
 * Used at deploy time (the `migrate` service of Docker Compose) and in
 * development containers; run it with `bun src/migrate.ts`.
 *
 * @module
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { logger } from '@templr/logging';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './index';

const log = logger.child({ module: 'database' });
const migrationsFolder = resolve(import.meta.dir, '../migrations');
const journal = resolve(migrationsFolder, 'meta/_journal.json');

try {
	if (existsSync(journal)) {
		await migrate(db, { migrationsFolder });
		log.info('Migrations applied');
	} else {
		log.info('No migrations to apply');
	}
} catch (thrown) {
	log.error({ err: thrown }, 'Failed to apply migrations');
	process.exitCode = 1;
} finally {
	await pool.end();
}
