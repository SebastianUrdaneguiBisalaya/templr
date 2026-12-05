import { describe, expect, test } from 'bun:test';
import type { McpAccess } from '@templr/auth';
import { AuthError, type AuthResult } from '@templr/auth/errors';
import { fakeData, memoryReader, memoryWriter, READ_ACCESS } from '../test-support';
import { createMcpRoute } from './route';

const URL = 'https://app.templr.dev/api/mcp';
const METADATA_URL = 'https://app.templr.dev/.well-known/oauth-protected-resource/api/mcp';

/** A route whose authentication answers `result`. */
function route(result: AuthResult<McpAccess>) {
	return createMcpRoute({ authenticate: () => Promise.resolve(result), reader: memoryReader(fakeData()), resourceMetadataUrl: METADATA_URL, writer: memoryWriter(fakeData()).writer });
}

/** A JSON-RPC request to the route. */
function rpc(method: string, params: object = {}) {
	return new Request(URL, {
		body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
		headers: { accept: 'application/json, text/event-stream', authorization: 'Bearer templr_key', 'content-type': 'application/json', 'mcp-protocol-version': '2025-06-18' },
		method: 'POST',
	});
}

/** The JSON-RPC result of a response, sent as JSON or as one server-sent event. */
async function resultOf(response: Response) {
	const text = await response.text();
	const json = text.startsWith('{')
		? text
		: (text
				.split('\n')
				.find(line => line.startsWith('data: '))
				?.slice('data: '.length) ?? '');
	return JSON.parse(json).result;
}

describe('createMcpRoute', () => {
	test('answers 401 with the protected resource metadata without valid credentials', async () => {
		const response = await route({ error: new AuthError('unauthorized', 'An access token or API key is required.'), ok: false })(rpc('tools/list'));

		expect(response.status).toBe(401);
		expect(response.headers.get('www-authenticate')).toContain(`resource_metadata="${METADATA_URL}"`);
	});

	test('answers 429 with Retry-After over the API key rate limit', async () => {
		const response = await route({ error: new AuthError('rate_limited', 'Too many requests.', undefined, 30), ok: false })(rpc('tools/list'));

		expect(response.status).toBe(429);
		expect(response.headers.get('retry-after')).toBe('30');
	});

	test('lists the tools to an authenticated caller', async () => {
		const response = await route({ data: READ_ACCESS, ok: true })(rpc('tools/list'));

		expect(response.status).toBe(200);
		const result = await resultOf(response);
		expect(result.tools.map((tool: { name: string }) => tool.name)).toEqual([
			'get_workspace_context',
			'list_assets',
			'list_templates',
			'get_template',
			'preview_template',
			'create_template',
			'update_template',
			'upload_asset',
			'describe_assets',
		]);
		expect(result.tools.filter((tool: { annotations: { readOnlyHint: boolean } }) => !tool.annotations.readOnlyHint).map((tool: { name: string }) => tool.name)).toEqual([
			'create_template',
			'update_template',
			'upload_asset',
			'describe_assets',
		]);
	});

	test('calls a tool with the caller workspace', async () => {
		const response = await route({ data: READ_ACCESS, ok: true })(rpc('tools/call', { arguments: {}, name: 'list_templates' }));

		const result = await resultOf(response);
		expect(JSON.parse(result.content[0].text).items.map((item: { name: string }) => item.name)).toEqual(['Welcome']);
	});
});
