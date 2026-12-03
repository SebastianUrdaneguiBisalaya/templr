import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import '../globals.css';
import { LOCALES } from '@templr/i18n';
import { I18nProvider } from '@templr/i18n/react';
import { getLocale, getT } from '@/lib/i18n';
import { SITE_NAME, SITE_URL } from '@/lib/site';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-sans' });

const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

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
		<html lang={locale} suppressHydrationWarning className={`h-full antialiased font-sans ${geistSans.variable} ${geistMono.variable}`}>
			<body className='min-h-full flex flex-col'>
				<I18nProvider locale={locale}>{children}</I18nProvider>
			</body>
		</html>
	);
}
