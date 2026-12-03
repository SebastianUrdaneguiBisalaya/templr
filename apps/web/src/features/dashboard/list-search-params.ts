/**
 * Search params shared by the web app's lists, as `nuqs` parsers: the same
 * definitions read them on the server (loaders) and keep them in sync with
 * the URL on the client.
 *
 * @module
 */

import { SORT_ORDERS } from '@templr/database/pagination';
import { parseAsString, parseAsStringLiteral } from 'nuqs/server';

/** The opaque page cursor of a list; none is the first page. */
export const cursorParam = parseAsString;

/** The order by last update: newest first (`desc`, the default, left out of the URL) or oldest first (`asc`). */
export const orderParam = parseAsStringLiteral(SORT_ORDERS).withDefault('desc');
