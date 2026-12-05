/**
 * The search params of the audit page: the page `cursor`, read on the server
 * and kept in sync with the URL by `nuqs`.
 *
 * @module
 */

import { createLoader, createSerializer } from 'nuqs/server';
import { cursorParam } from '@/features/dashboard/list-search-params';

/** The parsers of the audit page's search params. */
export const auditSearchParams = {
	cursor: cursorParam,
};

/** Reads the audit page's search params in a Server Component. */
export const loadAuditSearchParams = createLoader(auditSearchParams);

/** Builds a URL with the audit page's search params; empty values are left out. */
export const serializeAuditSearchParams = createSerializer(auditSearchParams);
