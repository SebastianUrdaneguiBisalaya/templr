import { getT } from '@/lib/i18n';
import { AuthSection } from './auth-section';
import { BackToSignIn } from './back-to-sign-in';

/** Shown when a verify link has no valid email: the user starts again from sign-in. */
export async function MissingEmail() {
	const t = await getT();
	return <AuthSection description={t('auth.missingEmail.description')} footer={<BackToSignIn label={t('auth.backToSignIn')} />} title={t('auth.missingEmail.title')} />;
}
