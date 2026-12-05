/**
 * How the tools answer: JSON as text, which every MCP client reads, and
 * errors as tool results (`isError`) so the model can read them and recover.
 *
 * @module
 */

import type { CallToolResult } from '@modelcontextprotocol/server';
import type { ReadError } from './reader';

/** The codes whose message is safe and useful for the model; any other failure gets a generic message. */
const CLIENT_ERROR_CODES: ReadonlySet<string> = new Set(['forbidden', 'invalid_document', 'invalid_input', 'not_found', 'quota_exceeded', 'storage_not_configured']);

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
 * A failed result the model can read: client errors (e.g. `not_found`,
 * `invalid_document`, `forbidden`) keep their message and validation issues,
 * so the model can fix the call; other failures get {@link SERVER_ERROR_MESSAGE}.
 *
 * @param error - The error of the operation or of the input validation.
 */
export function errorResult(error: ReadError): CallToolResult {
	const safe = CLIENT_ERROR_CODES.has(error.code);
	const message = safe ? error.message : SERVER_ERROR_MESSAGE;
	const issues = safe && error.issues && error.issues.length > 0 ? error.issues : undefined;
	return { content: [{ text: JSON.stringify({ error: { code: error.code, issues, message } }), type: 'text' }], isError: true };
}
