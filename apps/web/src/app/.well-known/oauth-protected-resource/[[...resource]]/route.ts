import { oauthDiscovery } from '@templr/auth';

/**
 * `GET /.well-known/oauth-protected-resource/api/mcp`: the protected resource
 * metadata of the MCP server (RFC 9728), which tells MCP clients where to
 * authorize. Served by `@templr/auth`.
 */
export const GET = oauthDiscovery;
