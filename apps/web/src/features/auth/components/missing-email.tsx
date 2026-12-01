import { getT } from '@/lib/i18n';
import { AuthCard } from './auth-card';
import { BackToSignIn } from './back-to-sign-in';

/** Shown when a verify or reset link has no valid email: the user starts again from sign-in. */
export async function MissingEmail() {
	const t = await getT();
	return <AuthCard description={t('auth.missingEmail.description')} footer={<BackToSignIn label={t('auth.verify.backToSignIn')} />} title={t('auth.missingEmail.title')} />;
}
