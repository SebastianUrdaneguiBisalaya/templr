import type { Locale, Translation } from '@templr/i18n';
import { APP_URL } from '@/lib/site';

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
		{ label: 'product', href: '#product' },
		{ label: 'selfHosted', href: '#self-hosted' },
		{ label: 'pricing', href: '#pricing' },
		{ label: 'developers', href: '#developers' },
		// The docs URLs always carry the locale (see `proxy.ts`).
		{ label: 'docs', href: `/${locale}/docs` },
	];
}

/** The sign-in page of the Templr app. */
export const SIGN_IN_URL = `${APP_URL}/auth/sign-in`;

/** The sign-up page of the Templr app, the "Start free" call to action. */
export const SIGN_UP_URL = `${APP_URL}/auth/sign-up`;
