import { openIdConfiguration } from '@templr/auth';

/**
 * `GET /.well-known/openid-configuration/api/auth`: the OpenID Connect
 * discovery document, which some MCP clients read instead of the OAuth
 * metadata. Served by `@templr/auth`.
 */
export const GET = openIdConfiguration;
