import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AuthSection } from '@/features/auth/components/auth-section';
import { OAuthErrorToast } from '@/features/auth/components/oauth-error-toast';
import { RedirectIfSignedIn } from '@/features/auth/components/redirect-if-signed-in';
import { SignInForm } from '@/features/auth/components/sign-in-form';
import { AUTH_PATHS } from '@/features/auth/paths';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.signIn.title') };
}

export default async function SignInPage() {
	const t = await getT();
	return (
		<AuthSection
			description={t('auth.signIn.description')}
			footer={
				<>
					{t('auth.signIn.noAccount')}&nbsp;
					<Link className='text-foreground hover:underline' href={AUTH_PATHS.signUp}>
						{t('auth.signIn.signUpLink')}
					</Link>
				</>
			}
			title={t('auth.signIn.title')}
		>
			<SignInForm />
			<Suspense>
				<RedirectIfSignedIn />
			</Suspense>
			<Suspense>
				<OAuthErrorToast />
			</Suspense>
		</AuthSection>
	);
}
