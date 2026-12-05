import { oauthDiscovery } from '@templr/auth';

/**
 * `GET /.well-known/oauth-authorization-server/api/auth`: the OAuth
 * authorization server metadata (RFC 8414) MCP clients read to register and
 * authorize. Served by `@templr/auth`.
 */
export const GET = oauthDiscovery;
