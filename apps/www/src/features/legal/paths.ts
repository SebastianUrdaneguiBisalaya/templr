/**
 * Paths of the legal pages, without a locale prefix (the proxy serves them in
 * the user's locale).
 *
 * @module
 */

import type { LegalDocumentKind } from '@templr/i18n';

/** The path of each legal page. */
export const LEGAL_PATHS: Readonly<Record<LegalDocumentKind, string>> = {
	privacy: '/privacy-policy',
	terms: '/terms-and-conditions',
};
