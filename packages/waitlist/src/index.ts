/**
 * `@templr/waitlist`: a waitlist stored in a private Google Sheet. It depends
 * on no other package of Templr, so it can be copied to another project.
 *
 * @example
 * ```ts
 * const config = sheetsConfigFromEnv();
 * if (!config.ok) throw config.error;
 * const waitlist = createWaitlist(createSheetsWriter(config.data));
 *
 * const result = await waitlist.join({ email: 'ada@example.com' }, clientIp);
 * ```
 *
 * @packageDocumentation
 */

export { WaitlistError, type WaitlistErrorCode, type WaitlistResult } from './errors';
export { type SheetsConfig, sheetsConfigFromEnv } from './sheets/config';
export { createSheetsWriter, type RowWriter, type SheetsTransport } from './sheets/writer';
export { type SignupInput, signupSchema } from './signup/schema';
export { createWaitlist, type Waitlist, type WaitlistOptions } from './signup/waitlist';
export { DEFAULT_RATE_LIMIT, type RateLimit } from './spam/rate-limit';
