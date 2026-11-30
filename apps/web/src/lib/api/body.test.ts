import { describe, expect, test } from 'bun:test';
import { readJsonBody } from './body';

const post = (body: BodyInit | null, headers: HeadersInit = {}) => new Request('http://localhost/api/v1/templates/x/render', { body, headers, method: 'POST' });

/** A body streamed in chunks, without `Content-Length`. */
function streamed(chunks: readonly string[]): ReadableStream<Uint8Array> {
	const encoder = new TextEncoder();
	return new ReadableStream({
		start(controller) {
			for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
			controller.close();
		},
	});
}

describe('readJsonBody', () => {
	test('parses JSON and reads an empty body as {}', async () => {
		expect(await readJsonBody(post('{"values":{"name":"Jane"}}'))).toEqual({ data: { values: { name: 'Jane' } }, ok: true });
		expect(await readJsonBody(post(null))).toEqual({ data: {}, ok: true });
	});

	test('reports invalid JSON', async () => {
		expect(await readJsonBody(post('{nope'))).toEqual({ ok: false, reason: 'invalid_json' });
	});

	test('rejects a declared Content-Length over the limit without reading the body', async () => {
		expect(await readJsonBody(post('{}', { 'content-length': '2048' }), 1024)).toEqual({ ok: false, reason: 'too_large' });
	});

	test('rejects a streamed body once it goes over the limit', async () => {
		expect(await readJsonBody(post(streamed(['{"a":"', 'x'.repeat(600), 'y'.repeat(600), '"}'])), 1024)).toEqual({ ok: false, reason: 'too_large' });
	});
});
