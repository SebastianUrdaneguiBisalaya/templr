/**
 * Joining the waitlist: rate limit, validation, honeypot and one row per sign-up.
 *
 * @module
 */

import { failure, success, type WaitlistResult } from '../errors';
import { neutralizeFormula } from '../sheets/sanitize';
import type { RowWriter } from '../sheets/writer';
import { createRateLimiter, type RateLimit } from '../spam/rate-limit';
import { type SignupInput, signupSchema } from './schema';

/** Options of {@link createWaitlist}. */
export interface WaitlistOptions {
	/** The clock, replaceable in tests. */
	readonly now?: () => Date;
	readonly rateLimit?: RateLimit;
}

/** A waitlist that stores its sign-ups with a {@link RowWriter}. */
export interface Waitlist {
	/**
	 * Adds a sign-up as a row: date, email, name and locale.
	 *
	 * @param input - The fields of the form.
	 * @param callerKey - Who is calling, e.g. the client IP; the rate limit counts per key.
	 */
	join(input: SignupInput, callerKey: string): Promise<WaitlistResult<null>>;
}

/**
 * Builds a waitlist.
 *
 * @param writer - Where the rows go, e.g. `createSheetsWriter`.
 * @param options - Rate limit and clock.
 */
export function createWaitlist(writer: RowWriter, { now = () => new Date(), rateLimit }: WaitlistOptions = {}): Waitlist {
	const allow = createRateLimiter(rateLimit, () => now().getTime());
	return {
		async join(input, callerKey) {
			if (!allow(callerKey)) return failure('rate_limited', 'Too many sign-ups. Try again later.');
			const parsed = signupSchema.safeParse(input);
			if (!parsed.success) return failure('validation_error', 'Invalid sign-up.', parsed.error);
			const { email, locale = '', name = '', website } = parsed.data;
			// A bot gets the same answer as a person, and nothing is stored.
			if (website) return success(null);
			return await writer.append([now().toISOString(), email, name, locale].map(neutralizeFormula));
		},
	};
}
