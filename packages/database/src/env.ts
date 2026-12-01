/**
 * Environment variables required by the database client and the migrations,
 * validated with Zod at startup.
 *
 * @module
 */

import { z } from 'zod';

const postgresUrl = (name: string) => z.url({ error: `${name} must be a postgres:// connection string.`, protocol: /^postgres(ql)?$/ });

const envSchema = z.object({
	/**
	 * Direct (unpooled) connection string, used only by migrations. Optional:
	 * set it when `DATABASE_URL` goes through a pooler (e.g. Neon). Empty counts as unset.
	 */
	DATABASE_DIRECT_URL: z.preprocess(value => (value === '' ? undefined : value), postgresUrl('DATABASE_DIRECT_URL').optional()),
	/** PostgreSQL connection string of the app: the bundled Docker database or an external one (pooled if it offers pooling). */
	DATABASE_URL: postgresUrl('DATABASE_URL'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid database environment:\n${z.prettifyError(parsed.error)}`);

/** The validated database environment. */
export const env = parsed.data;
