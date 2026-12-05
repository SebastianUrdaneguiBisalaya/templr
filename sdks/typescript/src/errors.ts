/**
 * Errors thrown by the Templr SDK.
 *
 * Every error extends {@link TemplrError} and carries a machine-readable
 * `code`. Errors returned by the API are {@link APIError} subclasses chosen by
 * HTTP status, with the `code`, `message` and `issues` sent by the API.
 *
 * @module
 */

/** Base class of every error thrown by the SDK. */
export class TemplrError extends Error {
	/** A machine-readable error code. */
	readonly code: string;

	constructor(message: string, code: string, options?: ErrorOptions) {
		super(message, options);
		this.name = new.target.name;
		this.code = code;
	}
}

/** The request could not reach the Templr server (DNS, TLS, refused connection...). */
export class APIConnectionError extends TemplrError {
	constructor(message = 'Could not connect to the Templr API.', options?: ErrorOptions, code = 'connection_error') {
		super(message, code, options);
	}
}

/** The request took longer than the configured timeout. */
export class APITimeoutError extends APIConnectionError {
	constructor(options?: ErrorOptions) {
		super('The request to the Templr API timed out.', options, 'timeout');
	}
}

/**
 * The API answered with a success status but a body the SDK does not
 * understand. This usually means the server runs an incompatible version of
 * the API.
 */
export class UnexpectedResponseError extends TemplrError {
	/** The HTTP status of the response. */
	readonly status: number;
	/** The raw response body. */
	readonly body: string;

	constructor(message: string, status: number, body: string, options?: ErrorOptions) {
		super(message, 'unexpected_response', options);
		this.status = status;
		this.body = body;
	}
}

/**
 * The storage bucket rejected the file of an image upload: a file of another
 * type or size than the upload was started with, or an expired upload.
 */
export class UploadError extends TemplrError {
	/** The HTTP status of the bucket response. */
	readonly status: number;
	/** The raw response body. */
	readonly body: string;

	constructor(status: number, body: string) {
		super(`The storage bucket rejected the file with HTTP ${status}.`, 'upload_failed');
		this.status = status;
		this.body = body;
	}
}

/** What the API sent with an error status. */
export interface APIErrorDetails {
	/** The error code sent by the API; `unknown_error` when the response has no Templr error body. */
	readonly code: string;
	/** Every validation problem found; empty for other errors. */
	readonly issues: readonly string[];
	readonly message: string;
	/** The HTTP status of the response. */
	readonly status: number;
}

/** The API answered with an error status. */
export class APIError extends TemplrError {
	/** The HTTP status of the response. */
	readonly status: number;
	/** Every validation problem found; empty for other errors. */
	readonly issues: readonly string[];

	constructor(details: APIErrorDetails) {
		super(`${details.status} ${details.code}: ${details.message}`, details.code);
		this.status = details.status;
		this.issues = details.issues;
	}
}

/** 400: the request is invalid (`invalid_input`, `validation_error`). */
export class BadRequestError extends APIError {}

/** 401: the API key is missing, unknown or expired (`unauthorized`). */
export class AuthenticationError extends APIError {}

/** 403: the API key scope does not allow this operation (`forbidden`). */
export class PermissionDeniedError extends APIError {}

/** 404: the resource does not exist or belongs to another workspace (`not_found`). */
export class NotFoundError extends APIError {}

/**
 * 409: the resource is not in the expected state, e.g. the file is not uploaded
 * yet (`upload_missing`), or another variable already has the new key (`conflict`).
 */
export class ConflictError extends APIError {}

/**
 * 422: the template document does not match the document model
 * (`invalid_document`); `issues` lists every problem, each naming the block it is in.
 */
export class UnprocessableEntityError extends APIError {}

/** 413: the request body is too large (`payload_too_large`). */
export class PayloadTooLargeError extends APIError {}

/** 429: the API key is over its rate limit (`rate_limited`). */
export class RateLimitError extends APIError {
	/** Seconds to wait before retrying, from the `Retry-After` header, when sent. */
	readonly retryAfter: number | null;

	constructor(details: APIErrorDetails, retryAfter: number | null) {
		super(details);
		this.retryAfter = retryAfter;
	}
}

/** 5xx: the server or its storage failed (`internal_error`, `storage_error`, `storage_not_configured`...). */
export class InternalServerError extends APIError {}
