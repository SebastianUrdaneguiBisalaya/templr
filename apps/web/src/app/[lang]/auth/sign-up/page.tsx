import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthLink } from '@/features/auth/components/auth-link';
import { AuthSection } from '@/features/auth/components/auth-section';
import { RedirectIfSignedIn } from '@/features/auth/components/redirect-if-signed-in';
import { SignUpForm } from '@/features/auth/components/sign-up-form';
import { WithLegalUrls } from '@/features/auth/components/with-legal-urls';
import { AUTH_PATHS } from '@/features/auth/paths';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.signUp.title') };
}

export default async function SignUpPage() {
	const t = await getT();
	return (
		<AuthSection
			description={t('auth.signUp.description')}
			footer={
				<>
					{t('auth.signUp.hasAccount')}&nbsp;
					<AuthLink href={AUTH_PATHS.signIn}>{t('auth.signUp.signInLink')}</AuthLink>
				</>
			}
			title={t('auth.signUp.title')}
		>
			<WithLegalUrls>{urls => <SignUpForm legalUrls={urls} />}</WithLegalUrls>
			<Suspense>
				<RedirectIfSignedIn />
			</Suspense>
		</AuthSection>
	);
}
