import { getLegalDocument } from '@templr/i18n';
import type { Metadata } from 'next';
import { LegalPage } from '@/features/legal/components/legal-page';
import { legalAlternates } from '@/features/legal/metadata';
import { getLocale } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const document = getLegalDocument(await getLocale(), 'terms');
	return { alternates: legalAlternates('terms'), description: document.description, title: document.title };
}

/** The terms page of the site. */
export default function TermsPage() {
	return <LegalPage kind='terms' />;
}
