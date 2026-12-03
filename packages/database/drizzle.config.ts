import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';
import { resolveMigrationUrl } from './src/connection/migration-url';

/** The monorepo keeps a single `.env` at its root; load it when running drizzle-kit from this package. */
const rootEnvFile = resolve(process.cwd(), '../../.env');
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

/**
 * The bundled Docker PostgreSQL or any external PostgreSQL the user configures:
 * `DATABASE_DIRECT_URL` when set (unpooled, e.g. Neon), otherwise `DATABASE_URL`.
 */
const url = resolveMigrationUrl({ DATABASE_DIRECT_URL: process.env.DATABASE_DIRECT_URL, DATABASE_URL: process.env.DATABASE_URL }) ?? '';

/** `generate` and `check` only read the schema files; every other command connects to the database. */
const connects = !process.argv.some(arg => arg === 'generate' || arg === 'check');
if (connects && !url) {
	throw new Error('DATABASE_URL (or DATABASE_DIRECT_URL) is required to run drizzle-kit.');
}

export default defineConfig({
	dbCredentials: { url },
	dialect: 'postgresql',
	out: './migrations',
	schema: './src/schema/tables.ts',
	strict: true,
	verbose: true,
});
