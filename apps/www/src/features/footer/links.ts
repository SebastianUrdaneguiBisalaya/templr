import type { Locale, Translation } from '@templr/i18n';
import { LEGAL_PATHS } from '@/features/legal/paths';
import { docsUrl, REPO_URL, SELF_HOSTING_DOCS_PATH } from '@/lib/site';

/** A text of the footer, as a key of `landing.footer`. */
export type FooterTextKey = keyof Translation['landing']['footer'];

/** A link of a footer column. */
export interface FooterLink {
	readonly href: string;
	readonly label: FooterTextKey;
}

/** A column of footer links under a heading. */
export interface FooterColumn {
	readonly heading: FooterTextKey;
	readonly links: readonly FooterLink[];
}

/** The link columns of the footer: Product, Developers and Legal. */
export function footerColumns(locale: Locale): readonly FooterColumn[] {
	const docs = docsUrl(locale);
	return [
		{
			heading: 'product',
			links: [
				{ label: 'editor', href: '/#editor' },
				{ label: 'components', href: '/#components' },
				{ label: 'pricing', href: '/#pricing' },
				{ label: 'changelog', href: `${REPO_URL}/releases` },
			],
		},
		{
			heading: 'developers',
			links: [
				{ label: 'docs', href: docs },
				// The API reference has no index page; its operations are listed in the docs sidebar.
				{ label: 'apiReference', href: docs },
				{ label: 'sdks', href: docs },
				{ label: 'selfHosting', href: docsUrl(locale, SELF_HOSTING_DOCS_PATH) },
			],
		},
		{
			heading: 'legal',
			links: [
				{ label: 'terms', href: LEGAL_PATHS.terms },
				{ label: 'privacy', href: LEGAL_PATHS.privacy },
				{ label: 'license', href: `${REPO_URL}/blob/main/LICENSE` },
				{ label: 'security', href: `${REPO_URL}/blob/main/SECURITY.md` },
				{ label: 'codeOfConduct', href: `${REPO_URL}/blob/main/CODE_OF_CONDUCT.md` },
			],
		},
	];
}
