/**
 * The component operations wired to the request: the user from the Better
 * Auth session and the page refresh of `next/cache`. Server only: used by the
 * Server Actions (`actions.ts`) and by Server Components to read.
 *
 * @module
 */

import { componentOperations } from '@templr/api';
import * as components from '@templr/components';
import { refresh } from 'next/cache';
import { currentEntitledUserId } from '../billing/server';

/** The component operations for the current request. */
export const componentsForRequest = componentOperations({
	components,
	currentUser: currentEntitledUserId,
	refresh,
});
