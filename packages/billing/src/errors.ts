/**
 * Error and result types of the billing package.
 *
 * @module
 */

import type { z } from 'zod';

/**
 * Machine-readable error categories:
 *
 * - `not_configured`: Mercado Pago is not configured on this instance, so billing does not exist (404).
 * - `invalid_configuration`: the Mercado Pago variables are set but invalid (500).
 * - `invalid_input`: the input is invalid (400).
 * - `not_found`: the plan or subscription does not exist, or the user cannot use billing (404).
 * - `already_subscribed`: the user already has a subscription that is not cancelled (409).
 * - `payment_rejected`: Mercado Pago rejected the card or the subscription (402).
 * - `provider_error`: Mercado Pago failed or could not be reached; retry later (502).
 * - `database_error`: the database query failed (500).
 * - `mailing_error`: an email could not be sent (500).
 * - `quota_exceeded`: the plan of the user (or of the workspace owner) does not allow creating more, or its renders of the month are used up (402).
 */
export type BillingErrorCode =
	| 'not_configured'
	| 'invalid_configuration'
	| 'invalid_input'
	| 'not_found'
	| 'already_subscribed'
	| 'payment_rejected'
	| 'provider_error'
	| 'database_error'
	| 'mailing_error'
	| 'quota_exceeded';

/** The single error type produced by the billing package. */
export class BillingError extends Error {
	override readonly name = 'BillingError';
	/** The error category. */
	readonly code: BillingErrorCode;
	/** Every validation problem found. Empty for other errors. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - The underlying error and validation issues, if any.
	 */
	constructor(code: BillingErrorCode, message: string, options: { readonly cause?: Error; readonly issues?: readonly string[] } = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** A failed operation carrying a typed {@link BillingError}. */
export interface BillingFailure {
	readonly data?: undefined;
	readonly error: BillingError;
	readonly ok: false;
}

/** The outcome of every billing operation. Errors are returned, never thrown. */
export type BillingResult<T> = { readonly data: T; readonly error?: undefined; readonly ok: true } | BillingFailure;

/** Wraps a value in a successful {@link BillingResult}. */
export function success<T>(data: T): BillingResult<T> {
	return { data, ok: true };
}

/** Wraps an error in a failed {@link BillingResult}. */
export function failure(error: BillingError): BillingFailure {
	return { error, ok: false };
}

/**
 * Converts a Zod validation error into a {@link BillingError}, one `path: message` issue per problem.
 *
 * @param code - The error category.
 * @param message - The error message.
 * @param error - The Zod error.
 */
export function fromZodError(code: BillingErrorCode, message: string, error: z.ZodError): BillingError {
	const issues = error.issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
	return new BillingError(code, message, { cause: error, issues });
}

/**
 * Runs a database call, returning what it throws as a `database_error`.
 *
 * @param message - The error message when the call throws.
 * @param operation - The database call.
 */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<BillingResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(new BillingError('database_error', message, { cause: thrown instanceof Error ? thrown : new Error(message, { cause: thrown }) }));
	}
}
