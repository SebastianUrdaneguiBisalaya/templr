/**
 * Applies pending Drizzle migrations from `packages/database/migrations`.
 * Used at deploy time (the `migrate` service of Docker Compose) and in
 * development containers; run it with `bun src/migrate.ts`.
 *
 * It opens its own connection with `DATABASE_DIRECT_URL` when set, otherwise
 * `DATABASE_URL` (see `connection/migration-url.ts`), instead of the app's pooled one.
 *
 * @module
 */

// Must run before `./env` reads the environment.
import './load-root-env';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { logger } from '@templr/logging';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { resolveMigrationUrl } from './connection/migration-url';
import { env } from './env';

const log = logger.child({ module: 'database' });
const migrationsFolder = resolve(import.meta.dir, '../migrations');
const journal = resolve(migrationsFolder, 'meta/_journal.json');

/** `DATABASE_URL` is validated as required, so there is always a URL. */
const pool = new Pool({ connectionString: resolveMigrationUrl(env) });
const db = drizzle({ client: pool });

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
