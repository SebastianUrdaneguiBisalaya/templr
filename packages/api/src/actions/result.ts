/**
 * Results of Server Actions and server-side reads. Errors from the packages
 * are class instances, which cannot cross to the client, so they are turned
 * into plain objects. Server errors never expose their message.
 *
 * @module
 */

import type { AssetsError, AssetsErrorCode } from '@templr/assets';
import type { AuthError, AuthErrorCode } from '@templr/auth';
import type { BillingError, BillingErrorCode } from '@templr/billing';
import type { BrandKitsError, BrandKitsErrorCode } from '@templr/brand-kits';
import type { ComponentsError, ComponentsErrorCode } from '@templr/components';
import { logger } from '@templr/logging';
import type { TemplatesError, TemplatesErrorCode } from '@templr/templates';
import type { z } from 'zod';

/** Every error code a Server Action returns. */
export type ActionErrorCode = AuthErrorCode | TemplatesErrorCode | AssetsErrorCode | ComponentsErrorCode | BillingErrorCode | BrandKitsErrorCode | 'invalid_input';

/** A plain, serializable error. */
export interface ActionError {
	readonly code: ActionErrorCode;
	/** Every validation problem found; empty for other errors. */
	readonly issues: readonly string[];
	readonly message: string;
}

/** The outcome of a Server Action: `{ ok, data }` or `{ ok, error }`. */
export type ActionResult<T> = { readonly data: T; readonly ok: true } | { readonly error: ActionError; readonly ok: false };

/** Codes whose message is replaced, because it may describe internals. */
const SERVER_ERROR_CODES: ReadonlySet<ActionErrorCode> = new Set(['database_error', 'invalid_configuration', 'invalid_settings', 'render_failed', 'storage_error']);

/** Shown instead of the message of a server error. */
export const SERVER_ERROR_MESSAGE = 'Something went wrong. Try again later.';

const log = logger.child({ module: 'actions' });

/**
 * Converts an error of a package into an {@link ActionError}, logging server errors.
 *
 * @param error - The error returned by `@templr/auth`, `@templr/templates`, `@templr/assets`, `@templr/components` or `@templr/billing`.
 */
export function toActionError(error: AuthError | TemplatesError | AssetsError | ComponentsError | BillingError | BrandKitsError): ActionError {
	const issues = 'issues' in error ? error.issues : [];
	if (!SERVER_ERROR_CODES.has(error.code)) return { code: error.code, issues, message: error.message };
	log.error({ code: error.code, err: error }, 'Server action failed');
	return { code: error.code, issues: [], message: SERVER_ERROR_MESSAGE };
}

/**
 * Converts a package result into an {@link ActionResult}.
 *
 * @param result - The result returned by a package.
 */
export function toActionResult<T>(
	result: { readonly data: T; readonly ok: true } | { readonly error: AuthError | TemplatesError | AssetsError | ComponentsError | BillingError | BrandKitsError; readonly ok: false }
): ActionResult<T> {
	return result.ok ? { data: result.data, ok: true } : { error: toActionError(result.error), ok: false };
}

/**
 * The `invalid_input` result of arguments that failed Zod validation.
 *
 * @param error - The Zod error.
 */
export function invalidInput(error: z.ZodError): { readonly error: ActionError; readonly ok: false } {
	const issues = error.issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
	return { error: { code: 'invalid_input', issues, message: 'The request is invalid.' }, ok: false };
}
