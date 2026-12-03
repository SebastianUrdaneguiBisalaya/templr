/**
 * Paths of the auth pages. They have no locale prefix: the proxy serves them
 * in the user's locale.
 *
 * @module
 */

/** Where a user lands once signed in, unless a `next` path says otherwise: the templates, the start page of the platform. */
export const AFTER_SIGN_IN_PATH = '/templates';

/** The auth pages without parameters. */
export const AUTH_PATHS = {
	signIn: '/auth/sign-in',
	signUp: '/auth/sign-up',
} as const;

/** The search param that carries where to go after signing in, e.g. back to an invitation. */
export const NEXT_PARAM = 'next';

/**
 * `value` when it is a path of this app, `undefined` otherwise. Rejects
 * absolute and protocol-relative URLs (`https://…`, `//evil.com`, `/\\evil.com`),
 * so `next` cannot send users to another site.
 *
 * @param value - The `next` search param.
 */
export function safeNextPath(value: string | null | undefined): string | undefined {
	if (!value?.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return undefined;
	return value;
}

/** The safe `next` path of the current URL. Browser only: call it from event handlers. */
export function nextFromLocation(): string | undefined {
	return safeNextPath(new URLSearchParams(window.location.search).get(NEXT_PARAM));
}

/**
 * `path` with a `next` search param, or `path` alone without one.
 *
 * @param path - An auth page, e.g. {@link AUTH_PATHS.signIn}.
 * @param next - Where to go after signing in.
 */
export function withNext(path: string, next: string | undefined): string {
	return next ? `${path}?${new URLSearchParams({ [NEXT_PARAM]: next }).toString()}` : path;
}

/**
 * The page that asks for the code emailed to `email`.
 *
 * @param email - Where the code was sent.
 * @param name - The name typed on sign-up, given to the account if the code creates it.
 * @param next - Where to go once signed in.
 */
export function verifyPath(email: string, name?: string, next?: string): string {
	const params = new URLSearchParams({ email });
	if (name) params.set('name', name);
	if (next) params.set(NEXT_PARAM, next);
	return `/auth/verify?${params.toString()}`;
}
