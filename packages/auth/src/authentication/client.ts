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
 * // Workspace API keys are managed on the server only (`createWorkspaceApiKey`,
 * // `listWorkspaceApiKeys`, `revokeWorkspaceApiKey`, `setApiKeyRateLimit`);
 * // their client endpoints are disabled.
 * ```
 *
 * @module
 */

import { apiKeyClient } from '@better-auth/api-key/client';
import { oauthProviderClient } from '@better-auth/oauth-provider/client';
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
		/**
		 * `oauthProviderClient` sends the signed OAuth query of the page with the
		 * sign-in requests, so signing in resumes the authorization of the MCP
		 * client that sent the user there.
		 */
		plugins: [apiKeyClient(), emailOTPClient(), oauthProviderClient(), organizationClient({ ac: accessControl, roles: WORKSPACE_ROLES })],
	});
}
