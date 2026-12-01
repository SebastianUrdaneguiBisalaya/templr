import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '@/features/auth/components/auth-card';
import { OAuthErrorToast } from '@/features/auth/components/oauth-error-toast';
import { SignInForm } from '@/features/auth/components/sign-in-form';
import { AUTH_PATHS } from '@/features/auth/paths';
import { readErrorParam } from '@/features/auth/schemas';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.signIn.title') };
}

export default async function SignInPage({ searchParams }: PageProps<'/[lang]/auth/sign-in'>) {
	const t = await getT();
	const error = readErrorParam((await searchParams).error);
	return (
		<AuthCard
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
			{error && <OAuthErrorToast error={error} />}
		</AuthCard>
	);
}
