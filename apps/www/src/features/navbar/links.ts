import type { Locale, Translation } from '@templr/i18n';
import { docsUrl } from '@/lib/site';

/** A text of the navbar, as a key of `landing.navbar`. */
export type NavbarTextKey = keyof Translation['landing']['navbar'];

/** A link of the navbar. */
export interface NavbarLink {
	readonly href: string;
	readonly label: NavbarTextKey;
}

/** The links of the navbar, in order: the sections of the landing page, then the docs. */
export function navbarLinks(locale: Locale): readonly NavbarLink[] {
	return [
		{ label: 'product', href: '/#product' },
		{ label: 'selfHosted', href: '/#self-hosted' },
		{ label: 'pricing', href: '/#pricing' },
		{ label: 'developers', href: '/#developers' },
		{ label: 'docs', href: docsUrl(locale) },
	];
}
