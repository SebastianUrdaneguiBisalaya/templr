/**
 * Short-lived signed passes: a subject (e.g. a user id) and an expiration,
 * signed with HMAC-SHA256. They let a cheap check (such as the proxy) trust a
 * fact computed earlier, without reading the database again. Pure: the secret
 * and the clock are parameters.
 *
 * @module
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

/** What a pass needs to be issued or verified. */
export interface PassKey {
	/** What the pass is for, so a pass of one kind is never accepted as another. */
	readonly purpose: string;
	/** The secret the pass is signed with. */
	readonly secret: string;
}

function signature({ purpose, secret }: PassKey, body: string): string {
	return createHmac('sha256', secret).update(`${purpose}.${body}`).digest('base64url');
}

/**
 * Issues a pass for a subject, valid for `ttlSeconds` from `now`.
 *
 * @returns `<subject>.<expires at, epoch seconds>.<signature>`.
 *
 * @example
 * ```ts
 * const pass = issuePass({ purpose: 'access', secret }, userId, 300);
 * ```
 */
export function issuePass(key: PassKey, subject: string, ttlSeconds: number, now: Date = new Date()): string {
	const body = `${subject}.${Math.floor(now.getTime() / 1000) + ttlSeconds}`;
	return `${body}.${signature(key, body)}`;
}

/**
 * Whether a pass was issued with this key for this subject and has not
 * expired yet. Anything malformed, tampered with or expired is `false`.
 */
export function verifyPass(key: PassKey, pass: string, subject: string, now: Date = new Date()): boolean {
	const parts = pass.split('.');
	if (parts.length !== 3) return false;
	const [passSubject = '', expiresAt = '', given = ''] = parts;
	if (passSubject !== subject || !/^\d+$/.test(expiresAt)) return false;
	if (Number(expiresAt) <= Math.floor(now.getTime() / 1000)) return false;
	const expected = Buffer.from(signature(key, `${passSubject}.${expiresAt}`));
	const actual = Buffer.from(given);
	return actual.length === expected.length && timingSafeEqual(actual, expected);
}
