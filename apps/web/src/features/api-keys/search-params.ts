/**
 * The search params of the API keys page: the page `cursor`, read on the
 * server and kept in sync with the URL by `nuqs`.
 *
 * @module
 */

import { createLoader, createSerializer } from 'nuqs/server';
import { cursorParam } from '@/features/dashboard/list-search-params';

/** The parsers of the API keys page's search params. */
export const apiKeysSearchParams = {
	cursor: cursorParam,
};

/** Reads the API keys page's search params in a Server Component. */
export const loadApiKeysSearchParams = createLoader(apiKeysSearchParams);

/** Builds a URL with the API keys page's search params; empty values are left out. */
export const serializeApiKeysSearchParams = createSerializer(apiKeysSearchParams);
