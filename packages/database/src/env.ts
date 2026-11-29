/**
 * Environment variables required by the database client, validated with Zod at startup.
 *
 * @module
 */

import { z } from 'zod';

const envSchema = z.object({
	/** PostgreSQL connection string: the bundled Docker database or an external one. */
	DATABASE_URL: z.url({ error: 'DATABASE_URL must be a postgres:// connection string.', protocol: /^postgres(ql)?$/ }),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid database environment:\n${z.prettifyError(parsed.error)}`);

/** The validated database environment. */
export const env = parsed.data;
