/**
 * The MCP server at `/api/mcp`: Streamable HTTP, stateless, served by
 * `mcp-handler`. Every request authenticates with an OAuth access token
 * (Claude Desktop, ChatGPT) or a workspace API key (Claude Code, Codex),
 * and its tools only see the workspace of that credential.
 *
 * @module
 */

import { bearerAuthChallengeResponse, type McpServer, OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server';
import type { AuthError, AuthResult, McpAccess } from '@templr/auth';
import { createMcpHandler } from 'mcp-handler';
import type { McpReader } from '../tools/reader';
import { SERVER_ERROR_MESSAGE } from '../tools/results';
import type { McpWriter } from '../tools/writer';
import { registerReadTools, registerWriteTools } from './tools';

/** What the client is told about the server when it connects. */
export const MCP_INSTRUCTIONS =
	'Templr stores the email templates of a workspace. Call get_workspace_context first: emails are built from its sections, styled by a brand kit, with the images of list_assets. Then create_template saves a draft: check it with preview_template and give the user its editorUrl. Nothing is published or sent.';

/** The name and version the server reports to clients. */
const SERVER_INFO = { name: 'templr', version: '1.0.0' } as const;

/** What {@link createMcpRoute} depends on; tests pass fakes. */
export interface McpRouteDeps {
	/** Authenticates the request (`requireMcpAccess`). */
	readonly authenticate: (request: Request) => Promise<AuthResult<McpAccess>>;
	/** The reads of the tools. */
	readonly reader: McpReader;
	/** Where the protected resource metadata is, for the `WWW-Authenticate` header of a `401`. */
	readonly resourceMetadataUrl: string;
	/** The writes of the tools. */
	readonly writer: McpWriter;
}

/**
 * The response to a request that failed authentication: `429` over the API
 * key's rate limit, `500` when the check itself failed, and otherwise `401`
 * with a `WWW-Authenticate` challenge that points to the protected resource
 * metadata, where clients find how to authorize.
 */
function refusal(error: AuthError, resourceMetadataUrl: string): Response {
	if (error.code === 'rate_limited') {
		const headers = error.retryAfterSeconds === null ? undefined : { 'Retry-After': String(error.retryAfterSeconds) };
		return Response.json({ error: { code: error.code, message: error.message } }, { headers, status: 429 });
	}
	if (error.code === 'database_error') return Response.json({ error: { code: 'internal_error', message: SERVER_ERROR_MESSAGE } }, { status: 500 });
	return bearerAuthChallengeResponse(new OAuthError(OAuthErrorCode.InvalidToken, error.message), { resourceMetadataUrl });
}

/**
 * Creates the handler of `/api/mcp` for `GET`, `POST` and `DELETE`: it
 * authenticates the request, then answers it with a server whose tools are
 * bound to the caller's workspace.
 *
 * @param deps - The authentication, the reads, the writes and the metadata URL.
 */
export function createMcpRoute(deps: McpRouteDeps): (request: Request) => Promise<Response> {
	return async request => {
		const caller = await deps.authenticate(request);
		if (!caller.ok) return refusal(caller.error, deps.resourceMetadataUrl);

		const handler = createMcpHandler(
			(server: McpServer) => {
				registerReadTools(server, deps.reader, caller.data);
				registerWriteTools(server, deps.writer, caller.data);
			},
			{
				instructions: MCP_INSTRUCTIONS,
				serverInfo: SERVER_INFO,
				telemetry: false,
			}
		);
		return await handler(request);
	};
}
