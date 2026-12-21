/**
 * The shape of the legal documents (terms and conditions, privacy policy).
 *
 * @module
 */

/** A block of text inside a section of a legal document. */
export type LegalBlock = { readonly type: 'paragraph'; readonly text: string } | { readonly type: 'list'; readonly items: readonly string[] } | { readonly type: 'note'; readonly text: string };

/** A numbered section of a legal document. */
export interface LegalSection {
	readonly blocks: readonly LegalBlock[];
	/** The anchor of the section, unique inside its document. */
	readonly id: string;
	readonly title: string;
}

/** A key point shown before the full text. */
export interface LegalHighlight {
	readonly text: string;
	readonly title: string;
}

/** A legal document in one language. */
export interface LegalDocument {
	/** One sentence that says what the document is for. */
	readonly description: string;
	readonly highlights: readonly LegalHighlight[];
	readonly sections: readonly LegalSection[];
	readonly title: string;
	/** The date of the last update, `YYYY-MM-DD`. */
	readonly updated: string;
}

/** The legal documents of the site. */
export type LegalDocumentKind = 'terms' | 'privacy';

/** The legal documents of one language. */
export type LegalDocuments = Readonly<Record<LegalDocumentKind, LegalDocument>>;
