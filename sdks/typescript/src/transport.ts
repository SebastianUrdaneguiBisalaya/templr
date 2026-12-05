/**
 * HTTP plumbing of the client: builds requests, sends them with `fetch`,
 * validates responses and maps errors. Internal; not exported by the package.
 *
 * @module
 */

import type { z } from 'zod';
import {
	APIConnectionError,
	APIError,
	type APIErrorDetails,
	APITimeoutError,
	AuthenticationError,
	BadRequestError,
	ConflictError,
	InternalServerError,
	NotFoundError,
	PayloadTooLargeError,
	PermissionDeniedError,
	RateLimitError,
	UnexpectedResponseError,
	UnprocessableEntityError,
	UploadError,
} from './errors.js';
import { errorBodySchema, type JsonValue } from './schemas.js';
import { VERSION } from './version.js';

/** The header that carries the workspace API key. */
export const API_KEY_HEADER = 'x-api-key';

/** Milliseconds to wait for each request by default. */
export const DEFAULT_TIMEOUT_MS = 30_000;

/** The value of a query parameter. */
export type QueryValue = string | number;

/** One call to the API. */
export interface ApiRequest {
	readonly body?: JsonValue;
	readonly method: 'DELETE' | 'GET' | 'PATCH' | 'POST';
	/** The path, starting with `/api/v1`. */
	readonly path: string;
	readonly query?: Readonly<Record<string, QueryValue | undefined>>;
}

/** A file sent to a presigned storage form, outside the API. */
export interface FileUpload {
	readonly contentType: string;
	readonly fields: Readonly<Record<string, string>>;
	readonly file: Blob | Uint8Array<ArrayBuffer>;
	readonly url: string;
}

/** A `fetch` implementation: the global `fetch` or any compatible function. */
export type Fetch = (input: URL, init: RequestInit) => Promise<Response>;

/** How to reach the API. */
export interface TransportOptions {
	readonly apiKey: string;
	readonly baseUrl: string;
	readonly fetch: Fetch;
	readonly timeoutMs: number;
}

/** Formats an id for a URL path, escaping anything that is not a plain path segment. */
export function pathId(id: string): string {
	return encodeURIComponent(id);
}

/**
 * Validates the base URL of a Templr instance and strips its trailing slashes.
 *
 * @throws TypeError when the URL is not an absolute `http` or `https` URL.
 */
export function normalizeBaseUrl(baseUrl: string): string {
	const url = URL.canParse(baseUrl) ? new URL(baseUrl) : null;
	if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) throw new TypeError(`baseUrl must be an absolute http(s) URL, got ${JSON.stringify(baseUrl)}`);
	return baseUrl.replace(/\/+$/, '');
}

/**
 * Rejects an empty API key.
 *
 * @throws TypeError when the API key is empty.
 */
export function validateApiKey(apiKey: string): string {
	if (apiKey.trim() === '') throw new TypeError('apiKey must not be empty');
	return apiKey;
}

function retryAfter(response: Response): number | null {
	const value = response.headers.get('retry-after');
	return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

function parseJson(text: string) {
	try {
		return { ok: true as const, value: JSON.parse(text) as JsonValue }; // JSON.parse returns untyped data; Zod validates it right after.
	} catch {
		return { ok: false as const };
	}
}

/** Builds the {@link APIError} subclass that matches an error response. */
export function errorFromResponse(response: Response, text: string): APIError {
	const json = parseJson(text);
	const parsed = json.ok ? errorBodySchema.safeParse(json.value) : null;
	const details: APIErrorDetails = parsed?.success
		? { code: parsed.data.error.code, issues: parsed.data.error.issues, message: parsed.data.error.message, status: response.status }
		: { code: 'unknown_error', issues: [], message: `HTTP ${response.status} response without a Templr error body.`, status: response.status };

	switch (response.status) {
		case 400:
			return new BadRequestError(details);
		case 401:
			return new AuthenticationError(details);
		case 403:
			return new PermissionDeniedError(details);
		case 404:
			return new NotFoundError(details);
		case 409:
			return new ConflictError(details);
		case 413:
			return new PayloadTooLargeError(details);
		case 422:
			return new UnprocessableEntityError(details);
		case 429:
			return new RateLimitError(details, retryAfter(response));
		default:
			return response.status >= 500 ? new InternalServerError(details) : new APIError(details);
	}
}

/** Sends requests with `fetch` and validates their responses. */
export class Transport {
	readonly #baseUrl: string;
	readonly #fetch: Fetch;
	readonly #headers: Readonly<Record<string, string>>;
	readonly #timeoutMs: number;
	readonly #userAgent = `templr-typescript/${VERSION}`;

	constructor(options: TransportOptions) {
		this.#baseUrl = normalizeBaseUrl(options.baseUrl);
		this.#fetch = options.fetch;
		this.#headers = { accept: 'application/json', 'user-agent': this.#userAgent, [API_KEY_HEADER]: validateApiKey(options.apiKey) };
		this.#timeoutMs = options.timeoutMs;
	}

	/**
	 * Sends a request and returns its body, validated by `schema`.
	 *
	 * @throws APIError when the API answers with an error status.
	 * @throws APIConnectionError when the server cannot be reached, or {@link APITimeoutError} on timeout.
	 * @throws UnexpectedResponseError when the body does not match `schema`.
	 */
	async send<Schema extends z.ZodType>(request: ApiRequest, schema: Schema): Promise<z.output<Schema>> {
		const url = new URL(`${this.#baseUrl}${request.path}`);
		for (const [name, value] of Object.entries(request.query ?? {})) if (value !== undefined) url.searchParams.set(name, String(value));

		const hasBody = request.body !== undefined;
		let response: Response;
		let text: string;
		try {
			response = await this.#fetch(url, {
				headers: hasBody ? { ...this.#headers, 'content-type': 'application/json' } : this.#headers,
				method: request.method,
				signal: AbortSignal.timeout(this.#timeoutMs),
				...(hasBody ? { body: JSON.stringify(request.body) } : {}),
			});
			text = await response.text();
		} catch (error) {
			if (error instanceof Error && error.name === 'TimeoutError') throw new APITimeoutError({ cause: error });
			throw new APIConnectionError(`Could not connect to the Templr API: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
		}

		if (!response.ok) throw errorFromResponse(response, text);

		const json = parseJson(text);
		const parsed = json.ok ? schema.safeParse(json.value) : null;
		if (!parsed?.success) {
			const reason = parsed ? parsed.error.message : 'the body is not JSON';
			throw new UnexpectedResponseError(`The API response does not match the expected shape: ${reason}`, response.status, text, parsed ? { cause: parsed.error } : undefined);
		}
		return parsed.data;
	}

	/**
	 * Sends a file to a presigned storage form: the fields, then the file as the
	 * last field. The form is for the bucket, not the API, so it never carries the API key.
	 *
	 * @throws UploadError when the bucket rejects the file.
	 * @throws APIConnectionError when the bucket cannot be reached, or {@link APITimeoutError} on timeout.
	 */
	async upload(upload: FileUpload): Promise<void> {
		const form = new FormData();
		for (const [name, value] of Object.entries(upload.fields)) form.append(name, value);
		form.append('file', new Blob([upload.file], { type: upload.contentType }), 'file');

		let response: Response;
		let text: string;
		try {
			response = await this.#fetch(new URL(upload.url), {
				body: form,
				headers: { 'user-agent': this.#userAgent },
				method: 'POST',
				signal: AbortSignal.timeout(this.#timeoutMs),
			});
			text = await response.text();
		} catch (error) {
			if (error instanceof Error && error.name === 'TimeoutError') throw new APITimeoutError({ cause: error });
			throw new APIConnectionError(`Could not connect to the storage bucket: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
		}
		if (!response.ok) throw new UploadError(response.status, text);
	}
}
