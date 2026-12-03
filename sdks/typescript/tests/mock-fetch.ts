/** A fake `fetch` that records requests and answers from a queue, so tests never touch the network. */

import { Templr } from '../src/client.js';
import type { JsonValue } from '../src/schemas.js';
import type { Fetch } from '../src/transport.js';

export const BASE_URL = 'https://templr.test';
export const API_KEY = 'tmpl_test_key';

/** A request the client sent. */
export interface RecordedRequest {
	readonly body: string | null;
	/** The `multipart/form-data` body, for uploads to the storage bucket. */
	readonly form: FormData | null;
	readonly headers: Headers;
	readonly method: string;
	readonly url: URL;
}

/** What the fake server answers: a response, or an error thrown by `fetch`. */
export type Reply = Response | Error;

/** A JSON response. */
export function json(status: number, body: JsonValue, headers: Record<string, string> = {}): Response {
	return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', ...headers }, status });
}

/** A fake `fetch` and the requests it received. */
export function mockFetch(...replies: Reply[]) {
	const requests: RecordedRequest[] = [];
	const queue = [...replies];
	const fetch: Fetch = (input, init) => {
		const body = typeof init.body === 'string' ? init.body : null;
		const form = init.body instanceof FormData ? init.body : null;
		requests.push({ body, form, headers: new Headers(init.headers), method: init.method ?? 'GET', url: new URL(input) });
		const reply = queue.shift();
		if (reply === undefined) return Promise.reject(new Error('No reply queued for this request'));
		return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply);
	};
	return { fetch, requests };
}

/** A client that answers with the given replies, and the requests it sends. */
export function clientWith(...replies: Reply[]) {
	const { fetch, requests } = mockFetch(...replies);
	return { client: new Templr({ apiKey: API_KEY, baseUrl: BASE_URL, fetch }), requests };
}

/** The only request a test sent. */
export function only(requests: readonly RecordedRequest[]): RecordedRequest {
	const [request] = requests;
	if (!request || requests.length !== 1) throw new Error(`Expected one request, got ${requests.length}`);
	return request;
}
