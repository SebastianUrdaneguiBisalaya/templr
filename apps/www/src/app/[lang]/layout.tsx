import type { Metadata } from 'next';
import { DM_Sans, Manrope } from 'next/font/google';
import '../globals.css';
import { LOCALES } from '@templr/i18n';
import { I18nProvider } from '@templr/i18n/react';
import { LandingToaster } from '@/components/landing-toaster';
import { getLocale, getT } from '@/lib/i18n';
import { SITE_NAME, SITE_URL } from '@/lib/site';

const manrope = Manrope({ subsets: ['latin'], variable: '--font-sans' });

const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-geist-mono' });

/** Every page is prerendered once per locale; the proxy picks which one to serve. */
export function generateStaticParams() {
	return LOCALES.map(locale => ({ lang: locale }));
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return {
		title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
		description: t('metadata.description'),
		applicationName: SITE_NAME,
		// Resolves the relative URLs of the metadata (canonical, alternates, Open Graph).
		metadataBase: new URL(SITE_URL),
		openGraph: { siteName: SITE_NAME, type: 'website' },
	};
}

export default async function RootLayout({ children }: LayoutProps<'/[lang]'>) {
	const locale = await getLocale();
	return (
		// `suppressHydrationWarning`: the docs theme (next-themes) sets the class of `<html>` before hydration.
		<html lang={locale} suppressHydrationWarning className={`h-full antialiased font-sans ${manrope.variable} ${dmSans.variable}`}>
			<body className='min-h-full flex flex-col'>
				<I18nProvider locale={locale}>
					{children}
					<LandingToaster />
				</I18nProvider>
			</body>
		</html>
	);
}
