import { googleClient } from '@templr/auth';
import { connection } from 'next/server';
import { type ReactNode, Suspense } from 'react';
import { type LegalUrls, legalUrls } from '@/features/legal/urls';
import { getLocale } from '@/lib/i18n';

/** What the sign-in and sign-up forms need from the configuration of the instance. */
interface AuthSettings {
	readonly googleSignIn: boolean;
	readonly legalUrls: LegalUrls;
}

interface WithAuthSettingsProps {
	readonly children: (settings: AuthSettings) => ReactNode;
}

/** Renders the form with the settings read at request time. */
async function RequestTime({ children }: WithAuthSettingsProps) {
	await connection();
	return children({ googleSignIn: googleClient !== undefined, legalUrls: legalUrls(await getLocale(), process.env.LEGAL_SITE_URL) });
}

/** Renders the form with the defaults: no Google button and the default URLs. */
async function Default({ children }: WithAuthSettingsProps) {
	return children({ googleSignIn: false, legalUrls: legalUrls(await getLocale(), undefined) });
}

/**
 * Gives a form the settings of the instance: whether Google sign-in is
 * configured and the URLs of the legal pages. They are read at request time,
 * since at build time (e.g. the Docker image) they are not known; the form
 * shows the defaults until then.
 */
export function WithAuthSettings({ children }: WithAuthSettingsProps) {
	return (
		<Suspense fallback={<Default>{children}</Default>}>
			<RequestTime>{children}</RequestTime>
		</Suspense>
	);
}
