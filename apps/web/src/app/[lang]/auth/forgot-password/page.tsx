import type { Metadata } from 'next';
import { AuthCard } from '@/features/auth/components/auth-card';
import { BackToSignIn } from '@/features/auth/components/back-to-sign-in';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.forgotPassword.title') };
}

export default async function ForgotPasswordPage() {
	const t = await getT();
	return (
		<AuthCard description={t('auth.forgotPassword.description')} footer={<BackToSignIn label={t('auth.forgotPassword.backToSignIn')} />} title={t('auth.forgotPassword.title')}>
			<ForgotPasswordForm />
		</AuthCard>
	);
}
