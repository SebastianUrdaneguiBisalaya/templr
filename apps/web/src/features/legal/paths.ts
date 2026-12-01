/**
 * Paths of the legal pages, without a locale prefix (the proxy serves them in
 * the user's locale).
 *
 * @module
 */

/** The legal pages. */
export const LEGAL_PATHS = {
	privacy: '/privacy-policy',
	terms: '/terms-and-conditions',
} as const;
