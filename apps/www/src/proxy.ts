import { isLocale, LOCALE_COOKIE, resolveLocale } from '@templr/i18n';
import { type NextRequest, NextResponse } from 'next/server';

/** The docs, whose URLs always carry the locale (`/en/docs`, `/es/docs`). */
const DOCS_PATH = '/docs';

/**
 * Serves every page in the user's locale: rewrites `/` to `/es` (the
 * `app/[lang]` routes) without changing the URL. The docs are redirected
 * instead (`/docs` to `/es/docs`), because their links and language switch
 * work on locale-prefixed URLs. The saved cookie wins over the browser's
 * `Accept-Language`.
 */
export function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	const [, first = ''] = pathname.split('/');
	if (isLocale(first)) return NextResponse.next();

	const locale = resolveLocale({ acceptLanguage: request.headers.get('accept-language'), cookie: request.cookies.get(LOCALE_COOKIE)?.value });
	const url = request.nextUrl.clone();
	url.pathname = pathname === '/' ? `/${locale}` : `/${locale}${pathname}`;
	const isDocs = pathname === DOCS_PATH || pathname.startsWith(`${DOCS_PATH}/`);
	return isDocs ? NextResponse.redirect(url) : NextResponse.rewrite(url);
}

export const config = {
	/** Pages only: skips route handlers (`/api`, e.g. the docs search), Next.js internals and files such as `favicon.ico`. */
	matcher: ['/((?!api|_next|.*\\..*).*)'],
};
