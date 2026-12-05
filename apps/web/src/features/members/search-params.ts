/**
 * The search params of the members page: the open `tab` and the page
 * `cursor` of the members list, read on the server and kept in sync with the
 * URL by `nuqs`.
 *
 * @module
 */

import { createLoader, createSerializer, parseAsStringLiteral } from 'nuqs/server';
import { cursorParam } from '@/features/dashboard/list-search-params';

/** The tabs of the members page; invitations only for roles that can invite. */
export const MEMBERS_TABS = ['members', 'invitations'] as const;

/** A tab of the members page. */
export type MembersTab = (typeof MEMBERS_TABS)[number];

/** The open tab: the members (the default, left out of the URL) or the pending invitations. */
export const membersTabParam = parseAsStringLiteral(MEMBERS_TABS).withDefault('members');

/** The parsers of the members page's search params. */
export const membersSearchParams = {
	cursor: cursorParam,
	tab: membersTabParam,
};

/** Reads the members page's search params in a Server Component. */
export const loadMembersSearchParams = createLoader(membersSearchParams);

/** Builds a URL with the members page's search params; empty values are left out. */
export const serializeMembersSearchParams = createSerializer(membersSearchParams);
