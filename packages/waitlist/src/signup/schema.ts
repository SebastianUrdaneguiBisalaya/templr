/**
 * The data of a waitlist sign-up.
 *
 * @module
 */

import { z } from 'zod';

/** A sign-up as the form sends it. */
export const signupSchema = z.object({
	email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
	/** The language of the form, e.g. `en`. */
	locale: z.string().trim().max(10).optional(),
	name: z.string().trim().max(100).optional(),
	/**
	 * Honeypot: a field hidden from people, which only bots fill in. Send the
	 * value of that input as it is.
	 */
	website: z.string().max(200).optional(),
});

/** The data {@link signupSchema} accepts. */
export type SignupInput = z.input<typeof signupSchema>;
