/**
 * The template operations wired to the request: the user from the Better Auth
 * session and the page refresh of `next/cache`. Server only: used by the
 * Server Actions (`actions.ts`) and by Server Components to read.
 *
 * @example
 * ```tsx
 * // A Server Component
 * const page = await templatesForRequest.list(workspaceId);
 * if (!page.ok) return <ErrorState code={page.error.code} />;
 * ```
 *
 * @module
 */

import { templateOperations } from '@templr/api';
import { configuredQuotas } from '@templr/billing';
import * as templates from '@templr/templates';
import { refresh } from 'next/cache';
import { currentEntitledUserId } from '../billing/server';

/** The template operations for the current request. */
export const templatesForRequest = templateOperations({
	currentUser: currentEntitledUserId,
	quotas: configuredQuotas,
	refresh,
	templates,
});
