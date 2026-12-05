/**
 * The access pass cookie of the proxy: lets it send users without access to
 * the checkout before rendering a page, reading the database only when the
 * pass is missing or expired. Only access is remembered: a user without it is
 * checked again on every request, so paying takes effect at once.
 *
 * @module
 */

import { ACCESS_PASS_SECONDS, issueAccessPass, verifyAccessPass } from '@templr/auth';
import type { NextRequest, NextResponse } from 'next/server';
import { billingEnabled, hasAccess } from './server';

/** The cookie holding the access pass. */
const ACCESS_PASS_COOKIE = 'templr.access_pass';

/** Whether a user may use the cloud, as the proxy sees it. */
export interface ProxyAccess {
	/** `null` when access could not be read: the page's own check decides. */
	readonly allowed: boolean | null;
	/** A new pass to keep in the cookie, when access was read from the database. */
	readonly pass: string | null;
}

/**
 * Whether the user may use the cloud: always without billing; otherwise from
 * a valid access pass or, without one, from the database.
 *
 * @param request - The incoming request, carrying the cookie.
 * @param userId - The user, from the session.
 */
export async function proxyAccess(request: NextRequest, userId: string): Promise<ProxyAccess> {
	if (!billingEnabled) return { allowed: true, pass: null };
	const pass = request.cookies.get(ACCESS_PASS_COOKIE)?.value;
	if (pass && verifyAccessPass(pass, userId)) return { allowed: true, pass: null };
	const access = await hasAccess(userId);
	if (!access.ok) return { allowed: null, pass: null };
	return { allowed: access.data, pass: access.data ? issueAccessPass(userId) : null };
}

/** Stores a new access pass, if any, in the response's cookies. */
export function withAccessPass(request: NextRequest, response: NextResponse, { pass }: ProxyAccess): NextResponse {
	if (pass) {
		response.cookies.set(ACCESS_PASS_COOKIE, pass, {
			httpOnly: true,
			maxAge: ACCESS_PASS_SECONDS,
			path: '/',
			sameSite: 'lax',
			secure: request.nextUrl.protocol === 'https:',
		});
	}
	return response;
}
