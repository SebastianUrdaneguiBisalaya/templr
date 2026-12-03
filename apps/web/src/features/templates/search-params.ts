/**
 * The search params of the template list: search text `q`, `order` and page
 * `cursor`, read on the server and kept in sync with the URL by `nuqs`.
 *
 * @module
 */

import { createLoader, createSerializer, parseAsString } from 'nuqs/server';
import { cursorParam, orderParam } from '@/features/dashboard/list-search-params';

/** The parsers of the template list's search params. */
export const templatesSearchParams = {
	cursor: cursorParam,
	order: orderParam,
	/** The search text; empty (left out of the URL) means no search. */
	q: parseAsString.withDefault(''),
};

/** Reads the template list's search params in a Server Component. */
export const loadTemplatesSearchParams = createLoader(templatesSearchParams);

/** Builds a URL with the template list's search params; default values are left out. */
export const serializeTemplatesSearchParams = createSerializer(templatesSearchParams);
