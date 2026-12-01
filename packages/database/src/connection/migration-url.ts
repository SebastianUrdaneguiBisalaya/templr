/**
 * Which connection string migrations use. Providers such as Neon give a
 * pooled URL (through PgBouncer in transaction mode) and a direct one;
 * migrations need the direct one, since a transaction-mode pooler can break
 * migration locks and statements that need a stable session. The app keeps
 * using the pooled `DATABASE_URL`.
 *
 * @module
 */

/** The variables {@link resolveMigrationUrl} reads. */
export interface MigrationUrlSources {
	/** The direct (unpooled) connection string, used only by migrations. */
	readonly DATABASE_DIRECT_URL?: string | undefined;
	/** The connection string of the app. */
	readonly DATABASE_URL?: string | undefined;
}

/**
 * The connection string for migrations: `DATABASE_DIRECT_URL` when set,
 * otherwise `DATABASE_URL` (the bundled PostgreSQL has no pooler, so one URL
 * is enough). Empty values count as unset. `undefined` when neither is set.
 *
 * @param sources - The two connection strings, e.g. read from `process.env`.
 *
 * @example
 * ```ts
 * const url = resolveMigrationUrl({ DATABASE_DIRECT_URL: process.env.DATABASE_DIRECT_URL, DATABASE_URL: process.env.DATABASE_URL });
 * ```
 */
export function resolveMigrationUrl(sources: MigrationUrlSources): string | undefined {
	return sources.DATABASE_DIRECT_URL || sources.DATABASE_URL || undefined;
}
