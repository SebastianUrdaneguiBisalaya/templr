/**
 * The common steps of every session-based operation: validate the arguments,
 * read the user from the session, call the package and convert its result.
 * Writes also refresh the current page when they succeed.
 *
 * @module
 */

import type { AssetsError } from '@templr/assets';
import type { AuthError } from '@templr/auth';
import type { BillingError } from '@templr/billing';
import type { BrandKitsError } from '@templr/brand-kits';
import type { ComponentsError } from '@templr/components';
import type { TemplatesError } from '@templr/templates';
import type { z } from 'zod';
import { type ActionResult, invalidInput, toActionError, toActionResult } from './result';

/** A result returned by a package. */
export type PackageResult<T> =
	| { readonly data: T; readonly ok: true }
	| { readonly error: AuthError | TemplatesError | AssetsError | ComponentsError | BillingError | BrandKitsError; readonly ok: false };

/**
 * What session-based operations depend on; injected so tests run without
 * Next.js. `U` is how the signed-in user is passed to the packages: their id
 * by default.
 */
export interface SessionDeps<U = string> {
	/** The signed-in user, read from the Better Auth session. */
	readonly currentUser: () => Promise<{ readonly data: U; readonly ok: true } | { readonly error: AuthError; readonly ok: false }>;
	/** Re-renders the current page after a write (`refresh` from `next/cache`). */
	readonly refresh: () => void;
}

/** Runs an operation for the signed-in user. */
export type Runner<U = string> = <S extends z.ZodType, T>(schema: S, args: z.input<S>, operation: (user: U, parsed: z.output<S>) => Promise<PackageResult<T>>) => Promise<ActionResult<T>>;

/**
 * Creates the `read` and `write` runners of a set of operations.
 *
 * @param deps - The session reader and the page refresh.
 */
export function sessionRunners<U = string>(deps: SessionDeps<U>): { readonly read: Runner<U>; readonly write: Runner<U> } {
	const read: Runner<U> = async (schema, args, operation) => {
		const parsed = schema.safeParse(args);
		if (!parsed.success) return invalidInput(parsed.error);
		const user = await deps.currentUser();
		if (!user.ok) return { error: toActionError(user.error), ok: false };
		return toActionResult(await operation(user.data, parsed.data));
	};

	const write: Runner<U> = async (schema, args, operation) => {
		const result = await read(schema, args, operation);
		if (result.ok) deps.refresh();
		return result;
	};

	return { read, write };
}
