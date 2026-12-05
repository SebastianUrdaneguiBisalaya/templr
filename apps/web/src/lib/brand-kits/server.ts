/**
 * The brand kit operations wired to the request: the user from the Better
 * Auth session and the page refresh of `next/cache`. Server only: used by the
 * Server Actions (`actions.ts`) and by Server Components to read.
 *
 * @module
 */

import { brandKitOperations } from '@templr/api';
import * as brandKits from '@templr/brand-kits';
import { refresh } from 'next/cache';
import { currentEntitledUserId } from '../billing/server';

/** The brand kit operations for the current request. */
export const brandKitsForRequest = brandKitOperations({
	brandKits,
	currentUser: currentEntitledUserId,
	refresh,
});
