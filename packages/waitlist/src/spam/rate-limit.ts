/**
 * A fixed-window rate limit kept in memory: each running instance counts on
 * its own, which slows bots down without a database.
 *
 * @module
 */

/** How many sign-ups a caller may send in a window of time. */
export interface RateLimit {
	readonly max: number;
	readonly windowMs: number;
}

/** Five sign-ups every ten minutes. */
export const DEFAULT_RATE_LIMIT: RateLimit = { max: 5, windowMs: 10 * 60_000 };

/**
 * Builds a limiter. It returns whether the caller may continue, and counts the call.
 *
 * @param limit - The allowed calls per window.
 * @param now - The clock, replaceable in tests.
 */
export function createRateLimiter({ max, windowMs }: RateLimit = DEFAULT_RATE_LIMIT, now: () => number = Date.now): (key: string) => boolean {
	const windows = new Map<string, { count: number; readonly endsAt: number }>();
	return key => {
		const time = now();
		for (const [stored, window] of windows) if (window.endsAt <= time) windows.delete(stored);
		const window = windows.get(key);
		if (!window) {
			windows.set(key, { count: 1, endsAt: time + windowMs });
			return true;
		}
		window.count += 1;
		return window.count <= max;
	};
}
