/**
 * API key expiration. It is fixed when the key is created and never renewed:
 *
 * - `{ kind: 'days', days }`: one of {@link EXPIRATION_PRESET_DAYS}.
 * - `{ kind: 'date', date }`: a custom date, between 1 and 365 days ahead.
 * - `{ kind: 'never' }`: the key never expires.
 *
 * Pure functions: no database or auth access.
 *
 * @module
 */

import { z } from 'zod';

const DAY_SECONDS = 24 * 60 * 60;

/** The preset lifetimes offered when creating a key, in days. */
export const EXPIRATION_PRESET_DAYS = [7, 30, 60, 90, 365] as const;

/** The shortest custom lifetime, in days. Matches the Better Auth API key plugin bounds. */
export const MIN_EXPIRATION_DAYS = 1;

/** The longest custom lifetime, in days. Matches the Better Auth API key plugin bounds. */
export const MAX_EXPIRATION_DAYS = 365;

export const apiKeyExpirationSchema = z.discriminatedUnion('kind', [
	z.object({ days: z.union(EXPIRATION_PRESET_DAYS.map(days => z.literal(days))), kind: z.literal('days') }),
	z.object({ date: z.coerce.date({ error: 'Invalid expiration date.' }), kind: z.literal('date') }),
	z.object({ kind: z.literal('never') }),
]);

/** When a new key expires. */
export type ApiKeyExpiration = z.input<typeof apiKeyExpirationSchema>;

/** Why an expiration was rejected. */
export type ExpirationError = 'invalid' | 'too_soon' | 'too_late';

/** The outcome of {@link expiresInSeconds}. */
export type ExpiresInResult = { readonly ok: true; readonly seconds: number | null } | { readonly error: ExpirationError; readonly ok: false };

/**
 * Converts an expiration into the `expiresIn` (seconds from now, or `null` for
 * never) that the Better Auth API key plugin expects.
 *
 * @param expiration - The requested expiration.
 * @param now - The current time.
 */
export function expiresInSeconds(expiration: ApiKeyExpiration, now: Date = new Date()): ExpiresInResult {
	const parsed = apiKeyExpirationSchema.safeParse(expiration);
	if (!parsed.success) return { error: 'invalid', ok: false };

	switch (parsed.data.kind) {
		case 'never':
			return { ok: true, seconds: null };
		case 'days':
			return { ok: true, seconds: parsed.data.days * DAY_SECONDS };
		case 'date': {
			const seconds = Math.floor((parsed.data.date.getTime() - now.getTime()) / 1000);
			if (seconds < MIN_EXPIRATION_DAYS * DAY_SECONDS) return { error: 'too_soon', ok: false };
			if (seconds > MAX_EXPIRATION_DAYS * DAY_SECONDS) return { error: 'too_late', ok: false };
			return { ok: true, seconds };
		}
	}
}
