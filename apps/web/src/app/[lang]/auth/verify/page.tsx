import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RedirectIfSignedIn } from '@/features/auth/components/redirect-if-signed-in';
import { VerifyContent } from '@/features/auth/components/verify-content';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.verify.title') };
}

export default function VerifyPage({ searchParams }: PageProps<'/[lang]/auth/verify'>) {
	return (
		<Suspense>
			<VerifyContent searchParams={searchParams} />
			<RedirectIfSignedIn />
		</Suspense>
	);
}
