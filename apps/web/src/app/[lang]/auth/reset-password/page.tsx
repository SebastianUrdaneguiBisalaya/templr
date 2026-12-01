import type { Metadata } from 'next';
import { AuthCard } from '@/features/auth/components/auth-card';
import { BackToSignIn } from '@/features/auth/components/back-to-sign-in';
import { MissingEmail } from '@/features/auth/components/missing-email';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { readEmailParam } from '@/features/auth/schemas';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.resetPassword.title') };
}

export default async function ResetPasswordPage({ searchParams }: PageProps<'/[lang]/auth/reset-password'>) {
	const t = await getT();
	const email = readEmailParam((await searchParams).email);
	if (!email) return <MissingEmail />;
	return (
		<AuthCard description={t('auth.resetPassword.description', { email })} footer={<BackToSignIn label={t('auth.resetPassword.backToSignIn')} />} title={t('auth.resetPassword.title')}>
			<ResetPasswordForm email={email} />
		</AuthCard>
	);
}
