/**
 * The MCP server of the app, wired to Better Auth, PostgreSQL and the bucket.
 *
 * @module
 */

import { MCP_RESOURCE_METADATA_URL, requireMcpAccess } from '@templr/auth';
import { databaseMcpReader } from './reader';
import { createMcpRoute } from './route';
import { databaseMcpWriter } from './writer';

/**
 * The handler of `/api/mcp` for `GET`, `POST` and `DELETE`.
 *
 * @example
 * ```ts
 * // apps/web/src/app/api/mcp/route.ts
 * export { mcpRoute as DELETE, mcpRoute as GET, mcpRoute as POST } from '@templr/mcp';
 * ```
 */
export const mcpRoute: (request: Request) => Promise<Response> = createMcpRoute({
	authenticate: requireMcpAccess,
	reader: databaseMcpReader,
	resourceMetadataUrl: MCP_RESOURCE_METADATA_URL,
	writer: databaseMcpWriter,
});
