/**
 * The search params of the settings page: the audit log page `cursor`, read
 * on the server and kept in sync with the URL by `nuqs`.
 *
 * @module
 */

import { createLoader, createSerializer } from 'nuqs/server';
import { cursorParam } from '@/features/dashboard/list-search-params';

/** The parsers of the settings page's search params. */
export const settingsSearchParams = {
	cursor: cursorParam,
};

/** Reads the settings page's search params in a Server Component. */
export const loadSettingsSearchParams = createLoader(settingsSearchParams);

/** Builds a URL with the settings page's search params; empty values are left out. */
export const serializeSettingsSearchParams = createSerializer(settingsSearchParams);
