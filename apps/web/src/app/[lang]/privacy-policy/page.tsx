import type { Metadata } from 'next';
import { DynamicMarker } from '@/lib/dynamic-marker';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('legal.privacy.title') };
}

/** Empty for now: the content will be added later. */
export default function PrivacyPage() {
	return (
		<main className='flex-1'>
			<DynamicMarker />
		</main>
	);
}
