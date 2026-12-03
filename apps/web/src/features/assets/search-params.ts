/**
 * The search params of the image gallery: the page `cursor`, read on the
 * server and kept in sync with the URL by `nuqs`.
 *
 * @module
 */

import { createLoader, createSerializer } from 'nuqs/server';
import { cursorParam } from '@/features/dashboard/list-search-params';

/** The parsers of the image gallery's search params. */
export const assetsSearchParams = {
	cursor: cursorParam,
};

/** Reads the image gallery's search params in a Server Component. */
export const loadAssetsSearchParams = createLoader(assetsSearchParams);

/** Builds a URL with the image gallery's search params; empty values are left out. */
export const serializeAssetsSearchParams = createSerializer(assetsSearchParams);
