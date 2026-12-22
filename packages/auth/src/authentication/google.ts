/**
 * Google sign-in is optional: an instance without a Google OAuth client signs
 * in with email codes only.
 *
 * @module
 */

import { z } from 'zod';

const optional = z
	.string()
	.trim()
	.optional()
	.transform(value => value || undefined);

/** The `GOOGLE_*` variables: set both, or neither. */
export const googleEnvSchema = z.object({ GOOGLE_CLIENT_ID: optional, GOOGLE_CLIENT_SECRET: optional }).refine(env => Boolean(env.GOOGLE_CLIENT_ID) === Boolean(env.GOOGLE_CLIENT_SECRET), {
	error: 'Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither.',
});

/** The Google OAuth client of the instance. */
export interface GoogleClient {
	readonly clientId: string;
	readonly clientSecret: string;
}

/**
 * The Google OAuth client, or `undefined` when Google sign-in is not configured.
 *
 * @param env - The parsed `GOOGLE_*` variables.
 */
export function googleClientOf(env: z.infer<typeof googleEnvSchema>): GoogleClient | undefined {
	const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = env;
	return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}
