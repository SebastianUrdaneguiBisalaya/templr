'use client';

import { localeSchema, serializeLocaleCookie } from '@templr/i18n';
import type { I18nProviderProps } from 'fumadocs-ui/contexts/i18n';
import { RootProvider } from 'fumadocs-ui/provider/next';
import type { ReactNode } from 'react';

/**
 * next-themes renders an inline script that sets the theme before the first
 * paint. React 19 warns when a client render creates it, e.g. when the docs are
 * opened from the landing page. On the client it is marked as data, which does
 * not warn; the script of the server render stays executable.
 */
const SCRIPT_PROPS = typeof window === 'undefined' ? {} : { type: 'application/json' };

interface DocsProviderProps {
	readonly children: ReactNode;
	/** The locale, languages and UI texts of the docs, from `i18nProvider`. */
	readonly i18n: Omit<I18nProviderProps, 'children' | 'onLocaleChange'>;
}

/**
 * The Fumadocs root provider (theme, search, i18n) of the docs. The language
 * switch saves the locale in the cookie the proxy reads, like the web app,
 * and loads the same page in the new locale with a full reload, so the theme
 * provider is rendered on the server again instead of remounting on the client.
 */
export function DocsProvider({ children, i18n }: DocsProviderProps) {
	function changeLanguage(value: string) {
		const parsed = localeSchema.safeParse(value);
		if (!parsed.success || parsed.data === i18n.locale) return;
		document.cookie = serializeLocaleCookie(parsed.data);
		// Docs URLs always start with the locale (`/en/docs/...`): swap it and keep the rest.
		const [, , ...rest] = window.location.pathname.split('/');
		window.location.assign(`/${[parsed.data, ...rest].join('/')}`);
	}

	return (
		<RootProvider i18n={{ ...i18n, onLocaleChange: changeLanguage }} theme={{ scriptProps: SCRIPT_PROPS }}>
			{children}
		</RootProvider>
	);
}
