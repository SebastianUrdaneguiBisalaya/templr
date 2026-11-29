import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import '../globals.css';
import { LOCALES } from '@templr/i18n';
import { I18nProvider } from '@templr/i18n/react';
import { Toaster } from '@templr/ui/components/toast';
import { TooltipProvider } from '@templr/ui/components/tooltip';
import { cn } from '@templr/ui/lib/utils';
import { ThemeProvider } from 'next-themes';
import { getLocale, getT } from '@/lib/i18n';

const geistSans = Geist({ subsets: ['latin'], variable: '--font-sans' });

const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

/** Every page is prerendered once per locale; the proxy picks which one to serve. */
export function generateStaticParams() {
	return LOCALES.map(locale => ({ lang: locale }));
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return {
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
					<ThemeProvider attribute='class' defaultTheme='system' disableTransitionOnChange enableSystem>
						<TooltipProvider>{children}</TooltipProvider>
						<Toaster />
					</ThemeProvider>
				</I18nProvider>
			</body>
		</html>
	);
}
