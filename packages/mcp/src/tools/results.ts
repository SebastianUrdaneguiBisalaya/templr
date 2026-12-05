/**
 * How the tools answer: JSON as text, which every MCP client reads, and
 * errors as tool results (`isError`) so the model can read them and recover.
 *
 * @module
 */

import type { CallToolResult } from '@modelcontextprotocol/server';
import type { ReadError } from './reader';

/** The codes whose message is safe and useful for the model; any other failure gets a generic message. */
const CLIENT_ERROR_CODES: ReadonlySet<string> = new Set(['invalid_input', 'not_found']);

/** The message of a server failure, which never exposes internals. */
export const SERVER_ERROR_MESSAGE = 'Templr could not complete the request. Try again later.';

/**
 * A successful result with the data as compact JSON.
 *
 * @param data - What the tool returns.
 */
export function jsonResult(data: object): CallToolResult {
	return { content: [{ text: JSON.stringify(data), type: 'text' }] };
}

/**
 * A failed result the model can read: `not_found` and `invalid_input` keep
 * their message; other failures get {@link SERVER_ERROR_MESSAGE}.
 *
 * @param error - The error of the read or of the input validation.
 */
export function errorResult(error: ReadError): CallToolResult {
	const message = CLIENT_ERROR_CODES.has(error.code) ? error.message : SERVER_ERROR_MESSAGE;
	return { content: [{ text: JSON.stringify({ error: { code: error.code, message } }), type: 'text' }], isError: true };
}
