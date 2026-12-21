import { describe, expect, test } from 'bun:test';
import { LOCALES } from '../locales';
import { getLegalDocument } from './index';

describe('legal documents', () => {
	for (const kind of ['terms', 'privacy'] as const) {
		test(`${kind} has the same structure in every language`, () => {
			const english = getLegalDocument('en', kind);
			for (const locale of LOCALES) {
				const other = getLegalDocument(locale, kind);
				expect(other.sections.length).toBe(english.sections.length);
				expect(other.highlights.length).toBe(english.highlights.length);
			}
		});

		test(`${kind} has unique section anchors and a valid date`, () => {
			for (const locale of LOCALES) {
				const document = getLegalDocument(locale, kind);
				const ids = document.sections.map(section => section.id);
				expect(new Set(ids).size).toBe(ids.length);
				expect(Number.isNaN(new Date(document.updated).getTime())).toBe(false);
			}
		});
	}
});
