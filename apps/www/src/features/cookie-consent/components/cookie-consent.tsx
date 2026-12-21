import { ConsentBanner, ConsentDialog, ConsentRoot } from 'c15t/next';
import type { ReactNode } from 'react';
import { AnalyticsTracker } from '@/features/analytics/components/analytics-tracker';
import { LEGAL_PATHS } from '@/features/legal/paths';
import { getLocale, getT } from '@/lib/i18n';
import { consentMessages } from '../messages';

interface CookieConsentProps {
	readonly children: ReactNode;
}

/**
 * The cookie consent of the landing page (and of its legal pages, never of the
 * docs or the app): the banner in the bottom-left corner, the preferences
 * dialog it opens, and the analytics tracker that waits for the visitor to
 * allow measurement. The copy follows the locale of the route.
 */
export async function CookieConsent({ children }: CookieConsentProps) {
	const [locale, t] = await Promise.all([getLocale(), getT()]);

	return (
		<ConsentRoot
			options={{
				overrides: { language: locale },
				i18n: { locale, detectBrowserLanguage: false, messages: { [locale]: consentMessages(t) } },
				legalLinks: { privacyPolicy: { href: LEGAL_PATHS.privacy, target: '_self' } },
			}}
		>
			{children}
			<ConsentBanner variant='floating' position='bottom-left' hideBranding />
			<ConsentDialog hideBranding />
			<AnalyticsTracker />
		</ConsentRoot>
	);
}
