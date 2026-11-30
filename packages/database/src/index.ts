/**
 * `@templr/database`: the PostgreSQL connection and the Drizzle client.
 *
 * @example
 * ```ts
 * import { db } from '@templr/database';
 * import { user } from '@templr/database/schema';
 *
 * const users = await db.select().from(user);
 * ```
 *
 * @packageDocumentation
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from './env';
import { type DatabaseHealthResult, pingDatabase } from './health/health';
import * as schema from './schema';

/** The shared PostgreSQL connection pool. */
export const pool = new Pool({ connectionString: env.DATABASE_URL });

/** The Drizzle client, typed with every table of the schema. */
export const db = drizzle({ client: pool, schema });

/** The type of the Drizzle client. */
export type Database = typeof db;

export {
	type DatabaseHealth,
	DatabaseHealthError,
	type DatabaseHealthErrorCode,
	type DatabaseHealthResult,
	DEFAULT_HEALTH_TIMEOUT_MS,
	type Pingable,
	pingDatabase,
} from './health/health';

/**
 * Checks that the shared pool can reach PostgreSQL.
 *
 * @example
 * ```ts
 * const health = await checkDatabase();
 * if (!health.ok) console.error(health.error.code); // 'unavailable' | 'timeout'
 * ```
 */
export function checkDatabase(): Promise<DatabaseHealthResult> {
	return pingDatabase(pool);
}
