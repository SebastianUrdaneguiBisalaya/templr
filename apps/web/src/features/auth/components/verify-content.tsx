import { getT } from '@/lib/i18n';
import { readEmailParam, readNameParam } from '../schemas';
import { AuthSection } from './auth-section';
import { BackToSignIn } from './back-to-sign-in';
import { MissingEmail } from './missing-email';
import { VerifyForm } from './verify-form';

interface VerifyContentProps {
	/** The page's search params: `email`, and `name` when coming from sign-up. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/** The verify page body. It reads the search params, so the page renders it inside `<Suspense>`. */
export async function VerifyContent({ searchParams }: VerifyContentProps) {
	const t = await getT();
	const params = await searchParams;
	const email = readEmailParam(params.email);
	if (!email) return <MissingEmail />;
	return (
		<AuthSection description={t('auth.verify.description', { email })} footer={<BackToSignIn label={t('auth.backToSignIn')} />} title={t('auth.verify.title')}>
			<VerifyForm email={email} name={readNameParam(params.name)} />
		</AuthSection>
	);
}
