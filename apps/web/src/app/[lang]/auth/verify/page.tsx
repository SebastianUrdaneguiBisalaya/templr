import type { Metadata } from 'next';
import { AuthCard } from '@/features/auth/components/auth-card';
import { BackToSignIn } from '@/features/auth/components/back-to-sign-in';
import { MissingEmail } from '@/features/auth/components/missing-email';
import { VerifyForm } from '@/features/auth/components/verify-form';
import { readEmailParam, readPurposeParam } from '@/features/auth/schemas';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.verify.title') };
}

export default async function VerifyPage({ searchParams }: PageProps<'/[lang]/auth/verify'>) {
	const t = await getT();
	const params = await searchParams;
	const email = readEmailParam(params.email);
	const purpose = readPurposeParam(params.purpose);
	if (!email || !purpose) return <MissingEmail />;
	return (
		<AuthCard description={t('auth.verify.description', { email })} footer={<BackToSignIn label={t('auth.verify.backToSignIn')} />} title={t('auth.verify.title')}>
			<VerifyForm email={email} purpose={purpose} />
		</AuthCard>
	);
}
