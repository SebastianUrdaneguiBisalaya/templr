import type { Locale } from '../locales';
import { legalEn } from './en';
import { legalEs } from './es';
import type { LegalDocument, LegalDocumentKind, LegalDocuments } from './types';

export type { LegalBlock, LegalDocument, LegalDocumentKind, LegalDocuments, LegalHighlight, LegalSection } from './types';

const DOCUMENTS: Readonly<Record<Locale, LegalDocuments>> = { en: legalEn, es: legalEs };

/**
 * A legal document of the site in a language.
 *
 * @param locale - The language of the document.
 * @param kind - The terms and conditions or the privacy policy.
 */
export function getLegalDocument(locale: Locale, kind: LegalDocumentKind): LegalDocument {
	return DOCUMENTS[locale][kind];
}
