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

import * as templates from '@templr/templates';
import { refresh } from 'next/cache';
import { getSession } from '../session';
import { templateOperations } from './operations';

/** The template operations for the current request. */
export const templatesForRequest = templateOperations({
	currentUserId: async () => {
		const session = await getSession();
		return session.ok ? { data: session.data.user.id, ok: true } : session;
	},
	refresh,
	templates,
});
