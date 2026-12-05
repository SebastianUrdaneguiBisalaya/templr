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

/** The search param of the signature of an OAuth query, and the one that lists the signed params. */
const OAUTH_SIGNATURE_PARAM = 'sig';
const OAUTH_SIGNED_NAMES_PARAM = 'ba_param';

/**
 * The signed OAuth query in `search`, when an MCP client (Claude Desktop,
 * ChatGPT) sent the user to sign in: only the signed params, so they can be
 * carried to the other auth pages. The Better Auth client sends it with the
 * sign-in request, and signing in then resumes the client's authorization.
 *
 * @param search - A URL query, e.g. `window.location.search`.
 * @returns The signed params, or `undefined` outside the OAuth flow.
 */
export function signedOAuthQuery(search: string): string | undefined {
	const params = new URLSearchParams(search);
	if (!params.has(OAUTH_SIGNATURE_PARAM)) return undefined;
	const signed = new Set([OAUTH_SIGNATURE_PARAM, OAUTH_SIGNED_NAMES_PARAM, ...params.getAll(OAUTH_SIGNED_NAMES_PARAM)]);
	const kept = new URLSearchParams([...params.entries()].filter(([key]) => signed.has(key)));
	return kept.toString();
}

/** The signed OAuth query of the current URL. Browser only: call it from event handlers. */
export function oauthQueryFromLocation(): string | undefined {
	return signedOAuthQuery(window.location.search);
}

/**
 * `path` with the `next` search param and the signed OAuth query, when there are.
 *
 * @param path - An auth page, e.g. {@link AUTH_PATHS.signIn}.
 * @param next - Where to go after signing in.
 * @param oauthQuery - The signed OAuth query to carry, from {@link oauthQueryFromLocation}.
 */
export function withNext(path: string, next: string | undefined, oauthQuery?: string): string {
	const params = new URLSearchParams(oauthQuery);
	if (next) params.set(NEXT_PARAM, next);
	const query = params.toString();
	return query ? `${path}?${query}` : path;
}

/**
 * The page that asks for the code emailed to `email`.
 *
 * @param email - Where the code was sent.
 * @param name - The name typed on sign-up, given to the account if the code creates it.
 * @param next - Where to go once signed in.
 * @param oauthQuery - The signed OAuth query to carry, from {@link oauthQueryFromLocation}.
 */
export function verifyPath(email: string, name?: string, next?: string, oauthQuery?: string): string {
	const params = new URLSearchParams(oauthQuery);
	params.set('email', email);
	if (name) params.set('name', name);
	if (next) params.set(NEXT_PARAM, next);
	return `/auth/verify?${params.toString()}`;
}
