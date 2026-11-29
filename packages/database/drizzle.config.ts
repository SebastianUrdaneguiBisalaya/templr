import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

/** The monorepo keeps a single `.env` at its root; load it when running drizzle-kit from this package. */
const rootEnvFile = resolve(process.cwd(), '../../.env');
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

/** The bundled Docker PostgreSQL or any external PostgreSQL the user configures. */
const url = process.env.DATABASE_URL ?? '';

/** `generate` and `check` only read the schema files; every other command connects to the database. */
const connects = !process.argv.some(arg => arg === 'generate' || arg === 'check');
if (connects && !url) {
	throw new Error('DATABASE_URL is required to run drizzle-kit.');
}

export default defineConfig({
	dbCredentials: { url },
	dialect: 'postgresql',
	out: './migrations',
	schema: './src/schema/index.ts',
	strict: true,
	verbose: true,
});
