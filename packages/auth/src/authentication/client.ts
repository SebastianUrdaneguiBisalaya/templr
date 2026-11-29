/**
 * Better Auth React client, with the plugins matching the server configuration.
 *
 * @example
 * ```ts
 * import { createAuthClient } from '@templr/auth/client';
 *
 * export const authClient = createAuthClient();
 *
 * await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
 * await authClient.signIn.emailOtp({ email, otp });
 * await authClient.signIn.social({ provider: 'google' });
 * ```
 *
 * @module
 */

import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient as createBetterAuthClient } from 'better-auth/react';

/** Options for {@link createAuthClient}. */
export interface AuthClientOptions {
	/** Base URL of the auth server. Defaults to the current origin. */
	readonly baseURL?: string;
}

/**
 * Creates the auth client used by the web app.
 *
 * @param options - Base URL of the auth server.
 */
export function createAuthClient(options: AuthClientOptions = {}) {
	return createBetterAuthClient({
		baseURL: options.baseURL,
		plugins: [emailOTPClient()],
	});
}
