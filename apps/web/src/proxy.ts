import { requireSession } from '@templr/auth';
import { isLocale, LOCALE_COOKIE, resolveLocale } from '@templr/i18n';
import { type NextRequest, NextResponse } from 'next/server';
import { AFTER_SIGN_IN_PATH, AUTH_PATHS } from '@/features/auth/paths';
import { CHECKOUT_PATH } from '@/features/billing/paths';
import { type ProxyAccess, proxyAccess, withAccessPass } from '@/lib/billing/access-pass';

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
 *
 * In the cloud, a user without access (who has not paid) is sent to the
 * checkout the same way, before any page or skeleton renders; access is
 * remembered for a few minutes in a signed cookie (`lib/billing/access-pass`).
 * Pages and operations still check it themselves.
 */
export async function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	const [, first = ''] = pathname.split('/');
	const prefixed = isLocale(first);
	const path = prefixed ? pathname.slice(first.length + 1) || '/' : pathname;

	let access: ProxyAccess = { allowed: null, pass: null };
	if (path === '/' || !isPublic(path)) {
		const session = await requireSession(request.headers);
		if (!session.ok) return redirectTo(request, AUTH_PATHS.signIn);
		// The checkout is the page for users without access: no need to check.
		if (path !== CHECKOUT_PATH) access = await proxyAccess(request, session.data.user.id);
		if (access.allowed === false) return redirectTo(request, CHECKOUT_PATH);
		if (path === '/') return withAccessPass(request, redirectTo(request, AFTER_SIGN_IN_PATH), access);
	}

	if (prefixed) return withAccessPass(request, NextResponse.next(), access);

	const locale = resolveLocale({ acceptLanguage: request.headers.get('accept-language'), cookie: request.cookies.get(LOCALE_COOKIE)?.value });
	const url = request.nextUrl.clone();
	url.pathname = `/${locale}${pathname}`;
	return withAccessPass(request, NextResponse.rewrite(url), access);
}

/** A redirect to a path of the app, without the query. */
function redirectTo(request: NextRequest, pathname: string): NextResponse {
	const url = request.nextUrl.clone();
	url.pathname = pathname;
	url.search = '';
	return NextResponse.redirect(url);
}

export const config = {
	/**
	 * Pages only: skips API routes (`/api` and `/api/...`, not pages such as
	 * `/api-keys`), Next.js internals and files such as `favicon.ico`.
	 */
	matcher: ['/((?!api/|api$|_next|.*\\..*).*)'],
};
