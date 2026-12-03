/**
 * The search params of the members page: the page `cursor` of the members
 * list, read on the server and kept in sync with the URL by `nuqs`.
 *
 * @module
 */

import { createLoader, createSerializer } from 'nuqs/server';
import { cursorParam } from '@/features/dashboard/list-search-params';

/** The parsers of the members page's search params. */
export const membersSearchParams = {
	cursor: cursorParam,
};

/** Reads the members page's search params in a Server Component. */
export const loadMembersSearchParams = createLoader(membersSearchParams);

/** Builds a URL with the members page's search params; empty values are left out. */
export const serializeMembersSearchParams = createSerializer(membersSearchParams);
