/**
 * Environment variables required by Better Auth, validated with Zod at startup.
 *
 * @module
 */

import { z } from 'zod';
import { googleClientOf, googleEnvSchema } from './google';

const envSchema = z.object({
	/** Secret used to sign cookies and tokens. Generate one with `openssl rand -base64 32`. */
	BETTER_AUTH_SECRET: z.string().min(32, { error: 'BETTER_AUTH_SECRET must be at least 32 characters.' }),
	/** Public base URL of the app, e.g. `http://localhost:3000`. */
	BETTER_AUTH_URL: z.url({ error: 'BETTER_AUTH_URL must be a valid URL.' }),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid auth environment:\n${z.prettifyError(parsed.error)}`);

const parsedGoogle = googleEnvSchema.safeParse(process.env);
if (!parsedGoogle.success) throw new Error(`Invalid auth environment:\n${z.prettifyError(parsedGoogle.error)}`);

/** The validated auth environment. */
export const env = parsed.data;

/** The Google OAuth client, or `undefined` when Google sign-in is not configured. */
export const googleClient = googleClientOf(parsedGoogle.data);
