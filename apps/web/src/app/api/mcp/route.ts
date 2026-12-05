/**
 * `/api/mcp`: the MCP server (Streamable HTTP, stateless). Requests need an
 * OAuth access token or a workspace API key; without one they get `401`
 * with the protected resource metadata. Served by `@templr/mcp`.
 */
export { mcpRoute as DELETE, mcpRoute as GET, mcpRoute as POST } from '@templr/mcp';
