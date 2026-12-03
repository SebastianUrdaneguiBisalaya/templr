/**
 * Error type and result helpers used across the Mercado Pago package.
 *
 * @module
 */

import type { z } from 'zod';
import type { MercadoPagoFailure, MercadoPagoSuccess } from './types';

/** A single issue reported by Zod. */
type ZodIssue = z.ZodError['issues'][number];

/**
 * Machine-readable error categories:
 *
 * - `validation_error`: the input given to the package is invalid; nothing was sent.
 * - `invalid_configuration`: the configuration is missing or invalid (e.g. no access token or webhook secret).
 * - `bad_request`: Mercado Pago rejected the request (HTTP 400 / 422), e.g. an invalid card token or currency.
 * - `unauthorized`: Mercado Pago rejected the credentials (HTTP 401 / 403).
 * - `not_found`: the resource does not exist (HTTP 404).
 * - `rate_limited`: too many requests; retry later (HTTP 429).
 * - `provider_error`: any other Mercado Pago failure (HTTP 5xx...); safe to retry with the same idempotency key.
 * - `timeout`: Mercado Pago did not answer in time; safe to retry with the same idempotency key.
 * - `network_error`: the request could not be sent.
 * - `unexpected_response`: Mercado Pago answered with a body the package does not understand.
 * - `invalid_signature`: a webhook has a missing, invalid or stale `x-signature`.
 * - `invalid_notification`: a webhook body is not a Mercado Pago notification.
 */
export type MercadoPagoErrorCode =
	| 'validation_error'
	| 'invalid_configuration'
	| 'bad_request'
	| 'unauthorized'
	| 'not_found'
	| 'rate_limited'
	| 'provider_error'
	| 'timeout'
	| 'network_error'
	| 'unexpected_response'
	| 'invalid_signature'
	| 'invalid_notification';

/** Optional details attached to a {@link MercadoPagoError}. */
export interface MercadoPagoErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every problem found, one human-readable entry each. */
	readonly issues?: readonly string[];
	/** The HTTP status code returned by Mercado Pago, if any. */
	readonly statusCode?: number | null;
}

/**
 * The single error type produced by the Mercado Pago package. Messages never
 * contain credentials.
 *
 * @example
 * ```ts
 * const result = await mercadoPago.subscriptions.create(input);
 * if (!result.ok && result.error.code === 'bad_request') {
 * 	console.error(result.error.issues);
 * }
 * ```
 */
export class MercadoPagoError extends Error {
	override readonly name = 'MercadoPagoError';
	/** The error category. */
	readonly code: MercadoPagoErrorCode;
	/** Every problem found. Empty when there are no details. */
	readonly issues: readonly string[];
	/** Mercado Pago's HTTP status code, or `null` when unavailable. */
	readonly statusCode: number | null;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: MercadoPagoErrorCode, message: string, options: MercadoPagoErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
		this.statusCode = options.statusCode ?? null;
	}
}

/**
 * Wraps a value in a successful {@link MercadoPagoResult}.
 *
 * @param data - The operation's output.
 */
export function success<T>(data: T): MercadoPagoSuccess<T> {
	return { data, ok: true };
}

/**
 * Wraps an error in a failed {@link MercadoPagoResult}.
 *
 * @param error - The error describing the failure.
 */
export function failure(error: MercadoPagoError): MercadoPagoFailure {
	return { error, ok: false };
}

/**
 * Converts a Zod validation error into a {@link MercadoPagoError}, turning every
 * issue into a readable `path: message` entry.
 *
 * @param code - The error category.
 * @param message - A human-readable summary.
 * @param error - The Zod error to convert.
 */
export function fromZodError(code: MercadoPagoErrorCode, message: string, error: z.ZodError): MercadoPagoError {
	return new MercadoPagoError(code, message, { cause: error, issues: describeIssues(error.issues) });
}

function describeIssues(issues: readonly ZodIssue[]): string[] {
	return issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
}
