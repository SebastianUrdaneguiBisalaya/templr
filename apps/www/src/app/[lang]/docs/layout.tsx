import { i18nProvider } from 'fumadocs-ui/i18n';
import { DocsLayout } from 'fumadocs-ui/layouts/spacious';
import type { Metadata } from 'next';
import { docsTranslations } from '@/lib/docs/i18n';
import { baseOptions } from '@/lib/docs/layout.shared';
import { DocsProvider } from '@/lib/docs/provider';
import { source } from '@/lib/docs/source';
import { getLocale, getT } from '@/lib/i18n';

/** The docs titles: `<page> · Templr Docs`. */
export const metadata: Metadata = {
	title: { default: 'Templr Docs', template: '%s · Templr Docs' },
};

/**
 * The docs, with the spacious layout: the sidebar (page tree of the locale,
 * SDK selector and search) and the content in a rounded panel whose header
 * holds the language switch, GitHub and the options menu (theme).
 */
export default async function DocsRootLayout({ children }: LayoutProps<'/[lang]/docs'>) {
	const locale = await getLocale();
	const t = await getT();
	return (
		<DocsProvider i18n={i18nProvider(docsTranslations, locale)}>
			<DocsLayout tree={source.getPageTree(locale)} {...baseOptions(locale, t('landing.docs.back'))}>
				{children}
			</DocsLayout>
		</DocsProvider>
	);
}
