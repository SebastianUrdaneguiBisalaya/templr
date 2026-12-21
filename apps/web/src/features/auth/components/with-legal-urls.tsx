import { connection } from 'next/server';
import { type ReactNode, Suspense } from 'react';
import { type LegalUrls, legalUrls } from '@/features/legal/urls';
import { getLocale } from '@/lib/i18n';

interface WithLegalUrlsProps {
	readonly children: (urls: LegalUrls) => ReactNode;
}

/** Renders the form with the URLs read at request time. */
async function RequestTime({ children }: WithLegalUrlsProps) {
	await connection();
	return children(legalUrls(await getLocale(), process.env.LEGAL_SITE_URL));
}

/** Renders the form with the default URLs. */
async function Default({ children }: WithLegalUrlsProps) {
	return children(legalUrls(await getLocale(), undefined));
}

/**
 * Gives a form the URLs of the terms and the privacy policy. `LEGAL_SITE_URL`
 * is read at request time, since at build time (e.g. the Docker image) it is
 * not known; the form shows the default URLs until then.
 */
export function WithLegalUrls({ children }: WithLegalUrlsProps) {
	return (
		<Suspense fallback={<Default>{children}</Default>}>
			<RequestTime>{children}</RequestTime>
		</Suspense>
	);
}
