/**
 * API key rate limits: no limit, or at most `maxRequests` per window of
 * `windowSeconds`. Workspaces have a default that new keys inherit, and each
 * key can override it. Pure functions: no database or auth access.
 *
 * @module
 */

import { z } from 'zod';

/** The largest number of requests per window. */
export const MAX_RATE_LIMIT_REQUESTS = 1_000_000;

/** The longest window: one day, in seconds. */
export const MAX_RATE_LIMIT_WINDOW_SECONDS = 24 * 60 * 60;

export const rateLimitSchema = z.discriminatedUnion('enabled', [
	z.object({ enabled: z.literal(false) }),
	z.object({
		enabled: z.literal(true),
		maxRequests: z
			.number()
			.int({ error: 'The maximum number of requests must be a whole number.' })
			.min(1, { error: 'Allow at least 1 request per window.' })
			.max(MAX_RATE_LIMIT_REQUESTS, { error: `Allow at most ${MAX_RATE_LIMIT_REQUESTS} requests per window.` }),
		windowSeconds: z
			.number()
			.int({ error: 'The window must be a whole number of seconds.' })
			.min(1, { error: 'The window must be at least 1 second.' })
			.max(MAX_RATE_LIMIT_WINDOW_SECONDS, { error: 'The window must be at most 1 day.' }),
	}),
]);

/** A rate limit, e.g. `{ enabled: true, maxRequests: 1000, windowSeconds: 60 }`. */
export type RateLimit = z.infer<typeof rateLimitSchema>;

/** The default when a workspace has not configured one. */
export const NO_RATE_LIMIT: RateLimit = { enabled: false };

/** The rate limit fields sent to the Better Auth API key endpoints. */
export type KeyRateLimitInput = { readonly rateLimitEnabled: false } | { readonly rateLimitEnabled: true; readonly rateLimitMax: number; readonly rateLimitTimeWindow: number };

/** The rate limit fields stored on a Better Auth API key. */
export interface KeyRateLimitFields {
	readonly rateLimitEnabled: boolean;
	readonly rateLimitMax: number | null;
	/** In milliseconds. */
	readonly rateLimitTimeWindow: number | null;
}

/** The rate limit columns of `workspace_api_settings`. */
export interface SettingsRateLimitColumns {
	readonly rateLimitEnabled: boolean;
	readonly rateLimitMax: number | null;
	readonly rateLimitWindowSeconds: number | null;
}

/**
 * Maps a rate limit to the fields of the Better Auth API key endpoints. A
 * disabled limit only turns `rateLimitEnabled` off: the plugin ignores the
 * stored window and maximum then.
 */
export function toKeyFields(rateLimit: RateLimit): KeyRateLimitInput {
	if (!rateLimit.enabled) return { rateLimitEnabled: false };
	return { rateLimitEnabled: true, rateLimitMax: rateLimit.maxRequests, rateLimitTimeWindow: rateLimit.windowSeconds * 1000 };
}

/** Reads the rate limit of a Better Auth API key. Incomplete limits count as no limit, as the plugin does. */
export function fromKeyFields(fields: KeyRateLimitFields): RateLimit {
	const { rateLimitEnabled, rateLimitMax, rateLimitTimeWindow } = fields;
	if (!rateLimitEnabled || rateLimitMax === null || rateLimitTimeWindow === null) return NO_RATE_LIMIT;
	return { enabled: true, maxRequests: rateLimitMax, windowSeconds: Math.ceil(rateLimitTimeWindow / 1000) };
}

/** Maps a rate limit to the columns of `workspace_api_settings`. */
export function toSettingsColumns(rateLimit: RateLimit): SettingsRateLimitColumns {
	if (!rateLimit.enabled) return { rateLimitEnabled: false, rateLimitMax: null, rateLimitWindowSeconds: null };
	return { rateLimitEnabled: true, rateLimitMax: rateLimit.maxRequests, rateLimitWindowSeconds: rateLimit.windowSeconds };
}

/** A rate limit as audit log details. */
export function rateLimitDetails(rateLimit: RateLimit): Readonly<Record<string, number | boolean>> {
	return rateLimit.enabled ? { enabled: true, maxRequests: rateLimit.maxRequests, windowSeconds: rateLimit.windowSeconds } : { enabled: false };
}

/** Reads the workspace default from its settings row; no row means {@link NO_RATE_LIMIT}. */
export function fromSettingsColumns(columns: SettingsRateLimitColumns | undefined): RateLimit {
	if (!columns?.rateLimitEnabled || columns.rateLimitMax === null || columns.rateLimitWindowSeconds === null) return NO_RATE_LIMIT;
	return { enabled: true, maxRequests: columns.rateLimitMax, windowSeconds: columns.rateLimitWindowSeconds };
}
