import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { connection } from 'next/server';
import '../globals.css';
import { LOCALES } from '@templr/i18n';
import { I18nProvider } from '@templr/i18n/react';
import { Toaster } from '@templr/ui/components/toast';
import { TooltipProvider } from '@templr/ui/components/tooltip';
import { cn } from '@templr/ui/lib/utils';
import { z } from 'zod';
import { DynamicMarker } from '@/lib/dynamic-marker';
import { getLocale, getT } from '@/lib/i18n';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-sans' });

const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

/** Every page is prerendered once per locale; the proxy picks which one to serve. */
export function generateStaticParams() {
	return LOCALES.map(locale => ({ lang: locale }));
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	// Share images need absolute URLs; social crawlers resolve them against the public base URL.
	// Read at request time: at build time (e.g. the Docker image) it is only a placeholder.
	await connection();
	const baseUrl = z.url().safeParse(process.env.BETTER_AUTH_URL);
	return {
		...(baseUrl.success && { metadataBase: new URL(baseUrl.data) }),
		title: { default: 'Templr', template: '%s · Templr' },
		description: t('metadata.description'),
	};
}

export default async function RootLayout({ children }: LayoutProps<'/[lang]'>) {
	const locale = await getLocale();
	return (
		<html lang={locale} suppressHydrationWarning className={cn('h-full', 'antialiased', 'font-sans', geistSans.variable, geistMono.variable)}>
			<body className='min-h-full flex flex-col'>
				<I18nProvider locale={locale}>
					<TooltipProvider>{children}</TooltipProvider>
					<Toaster />
				</I18nProvider>
				<DynamicMarker />
			</body>
		</html>
	);
}
