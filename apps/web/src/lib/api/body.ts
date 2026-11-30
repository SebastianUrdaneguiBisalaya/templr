/**
 * Bounded JSON request bodies for the REST API v1.
 *
 * @module
 */

import { z } from 'zod';

/** The largest request body the API accepts: 1 MiB. */
export const MAX_BODY_BYTES = 1024 * 1024;

/** A parsed JSON body, or why it could not be read. */
export type JsonBody = { readonly data: z.core.util.JSONType; readonly ok: true } | { readonly ok: false; readonly reason: 'too_large' | 'invalid_json' };

/**
 * Reads the body as JSON, stopping as soon as it is over `maxBytes`, whether
 * or not the client sent `Content-Length`. An empty body reads as `{}`.
 *
 * @param request - The incoming request.
 * @param maxBytes - The size limit in bytes.
 */
export async function readJsonBody(request: Request, maxBytes: number = MAX_BODY_BYTES): Promise<JsonBody> {
	const declared = Number(request.headers.get('content-length'));
	if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, reason: 'too_large' };

	const text = await readText(request, maxBytes);
	if (text === null) return { ok: false, reason: 'too_large' };
	if (text.trim() === '') return { data: {}, ok: true };

	try {
		return { data: z.json().parse(JSON.parse(text)), ok: true };
	} catch {
		return { ok: false, reason: 'invalid_json' };
	}
}

/** The body as text, or `null` once it goes over `maxBytes`. */
async function readText(request: Request, maxBytes: number): Promise<string | null> {
	if (request.body === null) return '';
	const reader = request.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;

	for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
		size += chunk.value.byteLength;
		if (size > maxBytes) {
			await reader.cancel();
			return null;
		}
		chunks.push(chunk.value);
	}

	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new TextDecoder().decode(bytes);
}
