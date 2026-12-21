import { getLegalDocument } from '@templr/i18n';
import type { Metadata } from 'next';
import { LegalPage } from '@/features/legal/components/legal-page';
import { legalAlternates } from '@/features/legal/metadata';
import { getLocale } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const document = getLegalDocument(await getLocale(), 'privacy');
	return { alternates: legalAlternates('privacy'), description: document.description, title: document.title };
}

/** The privacy page of the site. */
export default function PrivacyPage() {
	return <LegalPage kind='privacy' />;
}
