/**
 * Verification of the `x-signature` header that Mercado Pago adds to every webhook.
 *
 * The header looks like `ts=1704908010,v1=618c...`. `v1` is the hex HMAC-SHA256,
 * keyed with the webhook secret, of the manifest
 * `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`, where a part is left out
 * when its value is missing and an alphanumeric `data.id` is lowercased.
 *
 * @module
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { failure, MercadoPagoError, success } from '../errors';
import type { MercadoPagoResult } from '../types';

/** What {@link verifySignature} needs. */
export interface SignatureInput {
	/** The `data.id` query parameter of the notification URL, if any. */
	readonly dataId: string | null;
	/** The current time, in milliseconds since the epoch. */
	readonly now: number;
	/** The `x-request-id` header, if any. */
	readonly requestId: string | null;
	/** The webhook secret key from "Your integrations". */
	readonly secret: string;
	/** The `x-signature` header. */
	readonly signature: string | null;
	/** How old `ts` may be, in seconds. `0` disables the check. */
	readonly toleranceSeconds: number;
}

/** A verified signature. */
export interface VerifiedSignature {
	/** When Mercado Pago signed the notification, in milliseconds since the epoch. */
	readonly signedAt: number;
}

/**
 * Builds the manifest that Mercado Pago signs.
 *
 * @param dataId - The `data.id` query parameter, if any.
 * @param requestId - The `x-request-id` header, if any.
 * @param ts - The `ts` part of the `x-signature` header.
 */
export function signatureManifest(dataId: string | null, requestId: string | null, ts: string): string {
	let manifest = '';
	if (dataId) manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
	if (requestId) manifest += `request-id:${requestId};`;
	return `${manifest}ts:${ts};`;
}

/**
 * Verifies the `x-signature` header of a webhook. Fails with `invalid_signature`
 * when the header is missing, malformed, does not match or is older than the tolerance.
 *
 * @example
 * ```ts
 * const verified = verifySignature({
 * 	dataId: url.searchParams.get('data.id'), now: Date.now(),
 * 	requestId: request.headers.get('x-request-id'), secret,
 * 	signature: request.headers.get('x-signature'), toleranceSeconds: 300,
 * });
 * ```
 */
export function verifySignature(input: SignatureInput): MercadoPagoResult<VerifiedSignature> {
	if (!input.signature) return invalid('The x-signature header is missing.');

	const parts = new Map(
		input.signature.split(',').map(part => {
			const [key = '', ...value] = part.split('=');
			return [key.trim(), value.join('=').trim()] as const;
		})
	);
	const ts = parts.get('ts');
	const v1 = parts.get('v1');
	if (!ts || !/^\d+$/.test(ts) || !v1 || !/^[a-f0-9]{64}$/i.test(v1)) return invalid('The x-signature header is malformed.');

	const expected = createHmac('sha256', input.secret)
		.update(signatureManifest(input.dataId, input.requestId, ts))
		.digest();
	if (!timingSafeEqual(expected, Buffer.from(v1, 'hex'))) return invalid('The x-signature does not match.');

	// Mercado Pago documents `ts` in milliseconds but has also sent seconds.
	const value = Number(ts);
	const signedAt = value < 1e12 ? value * 1000 : value;
	if (input.toleranceSeconds > 0 && Math.abs(input.now - signedAt) > input.toleranceSeconds * 1000) return invalid('The x-signature is too old.');

	return success({ signedAt });
}

function invalid(message: string) {
	return failure(new MercadoPagoError('invalid_signature', message, { statusCode: 401 }));
}
