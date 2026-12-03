/**
 * The search params of the component list: `order` and page `cursor`, read
 * on the server and kept in sync with the URL by `nuqs`.
 *
 * @module
 */

import { createLoader, createSerializer } from 'nuqs/server';
import { cursorParam, orderParam } from '@/features/dashboard/list-search-params';

/** The parsers of the component list's search params. */
export const componentsSearchParams = {
	cursor: cursorParam,
	order: orderParam,
};

/** Reads the component list's search params in a Server Component. */
export const loadComponentsSearchParams = createLoader(componentsSearchParams);

/** Builds a URL with the component list's search params; default values are left out. */
export const serializeComponentsSearchParams = createSerializer(componentsSearchParams);
