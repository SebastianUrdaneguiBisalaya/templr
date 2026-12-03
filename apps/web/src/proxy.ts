import { requireSession } from '@templr/auth';
import { isLocale, LOCALE_COOKIE, resolveLocale } from '@templr/i18n';
import { type NextRequest, NextResponse } from 'next/server';
import { AFTER_SIGN_IN_PATH, AUTH_PATHS } from '@/features/auth/paths';

/** Pages anyone can open; every other page needs a session. */
const PUBLIC_PATHS = ['/auth', '/privacy-policy', '/terms-and-conditions'];

function isPublic(path: string): boolean {
	return PUBLIC_PATHS.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Serves every page in the user's locale without changing the URL: rewrites
 * `/auth/sign-in` to `/es/auth/sign-in` (the `app/[lang]` routes). The saved
 * cookie wins over the browser's `Accept-Language`.
 *
 * Without a valid session, protected pages redirect to sign-in before
 * rendering. The root has no page: it redirects to the templates with a valid
 * session and to sign-in without one. The session is validated, not only the
 * presence of its cookie, so an expired or deleted session never renders the
 * dashboard skeletons; it is read from the signed cookie cache, so most
 * requests skip the database. Protected pages still validate it themselves.
 */
export async function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	const [, first = ''] = pathname.split('/');
	const prefixed = isLocale(first);
	const path = prefixed ? pathname.slice(first.length + 1) || '/' : pathname;

	if (path === '/' || !isPublic(path)) {
		const session = await requireSession(request.headers);
		if (path === '/' || !session.ok) {
			const url = request.nextUrl.clone();
			url.pathname = path === '/' && session.ok ? AFTER_SIGN_IN_PATH : AUTH_PATHS.signIn;
			url.search = '';
			return NextResponse.redirect(url);
		}
	}

	if (prefixed) return NextResponse.next();

	const locale = resolveLocale({ acceptLanguage: request.headers.get('accept-language'), cookie: request.cookies.get(LOCALE_COOKIE)?.value });
	const url = request.nextUrl.clone();
	url.pathname = `/${locale}${pathname}`;
	return NextResponse.rewrite(url);
}

export const config = {
	/**
	 * Pages only: skips API routes (`/api` and `/api/...`, not pages such as
	 * `/api-keys`), Next.js internals and files such as `favicon.ico`.
	 */
	matcher: ['/((?!api/|api$|_next|.*\\..*).*)'],
};
