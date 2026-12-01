import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AuthSection } from '@/features/auth/components/auth-section';
import { RedirectIfSignedIn } from '@/features/auth/components/redirect-if-signed-in';
import { SignUpForm } from '@/features/auth/components/sign-up-form';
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
					<Link className='text-foreground hover:underline' href={AUTH_PATHS.signIn}>
						{t('auth.signUp.signInLink')}
					</Link>
				</>
			}
			title={t('auth.signUp.title')}
		>
			<SignUpForm />
			<Suspense>
				<RedirectIfSignedIn />
			</Suspense>
		</AuthSection>
	);
}
