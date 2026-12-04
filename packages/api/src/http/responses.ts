/**
 * JSON responses of the public REST API (`/api/v1`). Every error has the same
 * shape: `{ error: { code, message, issues } }`.
 *
 * @module
 */

import type { AssetsError, AssetsErrorCode } from '@templr/assets';
import type { AuthError, AuthErrorCode } from '@templr/auth';
import type { BillingError } from '@templr/billing';
import type { TemplatesError, TemplatesErrorCode } from '@templr/templates';
import type { z } from 'zod';

/**
 * Errors raised by the HTTP layer itself:
 *
 * - `cors_forbidden`: a browser preflight from an origin outside `API_CORS_ORIGINS` (403).
 * - `payload_too_large`: the request body is over the limit (413).
 * - `internal_error`: an unexpected failure while handling the request (500).
 */
export type HttpErrorCode = 'cors_forbidden' | 'payload_too_large' | 'internal_error';

/**
 * Errors of the plans of the cloud (only when billing is enabled):
 *
 * - `quota_exceeded`: the plan of the workspace owner does not allow creating more, or its renders of the month are used up (402).
 */
export type QuotaErrorCode = 'quota_exceeded';

/** Every error code the API returns. */
export type ApiErrorCode = AuthErrorCode | TemplatesErrorCode | AssetsErrorCode | HttpErrorCode | QuotaErrorCode;

/** The body of an error response. */
export interface ApiErrorBody {
	readonly error: {
		readonly code: ApiErrorCode;
		/** Every validation problem found; empty for other errors. */
		readonly issues: readonly string[];
		readonly message: string;
	};
}

/** The HTTP status of every error code. */
export const API_ERROR_STATUS: Readonly<Record<ApiErrorCode, number>> = {
	conflict: 409,
	cors_forbidden: 403,
	database_error: 500,
	forbidden: 403,
	internal_error: 500,
	invalid_document: 422,
	invalid_input: 400,
	not_found: 404,
	payload_too_large: 413,
	quota_exceeded: 402,
	rate_limited: 429,
	render_failed: 500,
	storage_error: 502,
	storage_not_configured: 503,
	unauthorized: 401,
	upload_missing: 409,
	validation_error: 400,
};

/** Messages of server errors are not shown to API clients. */
const SERVER_ERROR_MESSAGE = 'Something went wrong. Try again later.';

/** The HTTP status of an error code. */
export function statusOf(code: ApiErrorCode): number {
	return API_ERROR_STATUS[code];
}

/**
 * The response of an auth or templates error. `rate_limited` errors carry a
 * `Retry-After` header.
 *
 * @param error - The error returned by a package.
 */
export function errorResponse(error: AuthError | TemplatesError | AssetsError): Response {
	const status = statusOf(error.code);
	const headers = new Headers();
	if (error.code === 'rate_limited' && 'retryAfterSeconds' in error && error.retryAfterSeconds !== null) headers.set('Retry-After', String(error.retryAfterSeconds));
	const body: ApiErrorBody = {
		error: { code: error.code, issues: 'issues' in error ? error.issues : [], message: status >= 500 ? SERVER_ERROR_MESSAGE : error.message },
	};
	return Response.json(body, { headers, status });
}

/**
 * The `400 invalid_input` response of a request that failed Zod validation.
 *
 * @param error - The Zod error of the params, query or body.
 */
export function invalidInputResponse(error: z.ZodError): Response {
	const issues = error.issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
	const body: ApiErrorBody = { error: { code: 'invalid_input', issues, message: 'The request is invalid.' } };
	return Response.json(body, { status: statusOf('invalid_input') });
}

/**
 * The response of an error raised by the HTTP layer. Server errors never
 * expose their message.
 *
 * @param code - The error category.
 * @param message - A human-readable description for the client.
 */
export function httpErrorResponse(code: HttpErrorCode, message: string): Response {
	const status = statusOf(code);
	const body: ApiErrorBody = { error: { code, issues: [], message: status >= 500 ? SERVER_ERROR_MESSAGE : message } };
	return Response.json(body, { status });
}

/**
 * The response of a failed quota check: `402 quota_exceeded` with the plan's
 * limit in the message; any other failure (the usage could not be read) is
 * a `500` without details.
 *
 * @param error - The error of the quota check.
 */
export function quotaErrorResponse(error: BillingError): Response {
	if (error.code === 'quota_exceeded') {
		const body: ApiErrorBody = { error: { code: 'quota_exceeded', issues: [], message: error.message } };
		return Response.json(body, { status: statusOf('quota_exceeded') });
	}
	return httpErrorResponse('internal_error', SERVER_ERROR_MESSAGE);
}
