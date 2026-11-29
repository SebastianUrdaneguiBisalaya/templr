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
 *
 * // Workspaces are Better Auth organizations.
 * await authClient.organization.create({ name: 'Acme', slug: 'acme' });
 * await authClient.organization.inviteMember({ email, role: 'editor' });
 * await authClient.organization.acceptInvitation({ invitationId });
 *
 * // Workspace API keys are created and updated on the server (`createWorkspaceApiKey`, `setApiKeyRateLimit`).
 * await authClient.apiKey.list({ query: { organizationId } });
 * await authClient.apiKey.delete({ keyId });
 * ```
 *
 * @module
 */

import { apiKeyClient } from '@better-auth/api-key/client';
import { emailOTPClient, organizationClient } from 'better-auth/client/plugins';
import { createAuthClient as createBetterAuthClient } from 'better-auth/react';
import { accessControl, WORKSPACE_ROLES } from '../authorization/permissions';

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
		plugins: [apiKeyClient(), emailOTPClient(), organizationClient({ ac: accessControl, roles: WORKSPACE_ROLES })],
	});
}
