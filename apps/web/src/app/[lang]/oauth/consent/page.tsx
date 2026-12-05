import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ConsentContent } from '@/features/oauth/components/consent-content';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('oauthConsent.title') };
}

/**
 * `/oauth/consent`: where an MCP client (Claude Desktop, ChatGPT) sends the
 * user to approve it, with the signed OAuth query in the URL. The user picks
 * the workspace and the access.
 */
export default function OAuthConsentPage({ searchParams }: PageProps<'/[lang]/oauth/consent'>) {
	return (
		<Suspense>
			<ConsentContent searchParams={searchParams} />
		</Suspense>
	);
}
