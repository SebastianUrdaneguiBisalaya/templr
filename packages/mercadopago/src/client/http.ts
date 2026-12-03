/**
 * The HTTP client used by every feature: authentication, idempotency keys,
 * timeouts, Zod-validated responses and typed errors.
 *
 * @module
 */

import { z } from 'zod';
import { failure, fromZodError, MercadoPagoError, type MercadoPagoErrorCode, success } from '../errors';
import type { MercadoPagoResult } from '../types';
import type { ResolvedConfig } from './config';

/** The `fetch` signature the client needs; lets tests replace the network. */
export type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/** The values accepted in a query string. */
export type QueryValue = string | number | boolean | undefined;

/** A request to the Mercado Pago API. */
export interface ApiRequest<Schema extends z.ZodType> {
	/** The JSON body of a `POST` or `PUT`. */
	readonly body?: object;
	/** The idempotency key of a `POST` or `PUT`. Defaults to a random UUID. */
	readonly idempotencyKey?: string;
	/** The HTTP method. */
	readonly method: 'GET' | 'POST' | 'PUT';
	/** The path, starting with `/`. Dynamic segments must already be encoded. */
	readonly path: string;
	/** Query parameters; `undefined` values are skipped. */
	readonly query?: Readonly<Record<string, QueryValue>>;
	/** The schema of a successful response body. */
	readonly schema: Schema;
}

/** Sends requests to the Mercado Pago API. Never throws. */
export interface HttpClient {
	/** Sends one request and parses its response with the request's schema. */
	request<Schema extends z.ZodType>(request: ApiRequest<Schema>): Promise<MercadoPagoResult<z.output<Schema>>>;
}

/** The error body returned by Mercado Pago. Every field is optional because it varies by endpoint. */
const errorBodySchema = z.object({
	cause: z
		.array(z.object({ code: z.union([z.string(), z.number()]).nullish(), description: z.string().nullish() }))
		.nullish()
		.catch(null),
	error: z.string().nullish(),
	message: z.string().nullish(),
});

/** Maps an HTTP status code returned by Mercado Pago to a {@link MercadoPagoErrorCode}. */
export function codeOfStatus(status: number): MercadoPagoErrorCode {
	if (status === 400 || status === 422) return 'bad_request';
	if (status === 401 || status === 403) return 'unauthorized';
	if (status === 404) return 'not_found';
	if (status === 429) return 'rate_limited';
	return 'provider_error';
}

/**
 * Creates the HTTP client.
 *
 * @param config - The resolved configuration.
 * @param fetcher - The `fetch` implementation. Defaults to the global one.
 */
export function createHttpClient(config: ResolvedConfig, fetcher: Fetch = fetch): HttpClient {
	const baseUrl = config.baseUrl.replace(/\/+$/, '');

	return {
		async request<Schema extends z.ZodType>(request: ApiRequest<Schema>): Promise<MercadoPagoResult<z.output<Schema>>> {
			const headers: Record<string, string> = { Accept: 'application/json', Authorization: `Bearer ${config.accessToken}` };
			const init: RequestInit = { headers, method: request.method, signal: AbortSignal.timeout(config.timeoutMs) };
			if (request.method !== 'GET') {
				headers['Content-Type'] = 'application/json';
				headers['X-Idempotency-Key'] = request.idempotencyKey ?? crypto.randomUUID();
				init.body = JSON.stringify(request.body ?? {});
			}

			let response: Response;
			try {
				response = await fetcher(`${baseUrl}${request.path}${toQueryString(request.query)}`, init);
			} catch (thrown) {
				const cause = thrown instanceof Error ? thrown : new Error('Unexpected network failure.', { cause: thrown });
				if (cause.name === 'TimeoutError' || cause.name === 'AbortError') {
					return failure(new MercadoPagoError('timeout', `Mercado Pago did not answer within ${config.timeoutMs} ms.`, { cause }));
				}
				return failure(new MercadoPagoError('network_error', 'Could not reach Mercado Pago.', { cause }));
			}

			const body = await response.json().catch(() => null);

			if (!response.ok) {
				const details = errorBodySchema.safeParse(body);
				return failure(toApiError(response.status, details.success ? details.data : null));
			}

			const parsed = request.schema.safeParse(body);
			if (!parsed.success) {
				const error = fromZodError('unexpected_response', `Unexpected Mercado Pago response for ${request.method} ${request.path}.`, parsed.error);
				return failure(new MercadoPagoError(error.code, error.message, { cause: error, issues: error.issues, statusCode: response.status }));
			}
			return success(parsed.data);
		},
	};
}

/** Builds a query string, skipping `undefined` values. */
function toQueryString(query: ApiRequest<z.ZodType>['query']): string {
	if (!query) return '';
	const params = new URLSearchParams();
	for (const [name, value] of Object.entries(query)) if (value !== undefined) params.set(name, String(value));
	const text = params.toString();
	return text ? `?${text}` : '';
}

/** Converts a Mercado Pago error response into a {@link MercadoPagoError}. */
function toApiError(status: number, details: z.output<typeof errorBodySchema> | null): MercadoPagoError {
	const issues = (details?.cause ?? []).map(cause => [cause.code, cause.description].filter(part => part !== null && part !== undefined && part !== '').join(': ')).filter(issue => issue !== '');
	const message = details?.message ?? details?.error ?? `Mercado Pago responded with status ${status}.`;
	return new MercadoPagoError(codeOfStatus(status), message, { issues, statusCode: status });
}

/** Encodes one dynamic path segment. */
export function segment(value: string | number): string {
	return encodeURIComponent(String(value));
}
