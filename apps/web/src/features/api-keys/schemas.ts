/**
 * Zod schemas of the API key forms, built with the `t` function so the
 * validation messages shown under the fields are translated. They turn the
 * form values into the inputs of the API key server actions.
 *
 * @module
 */

import {
	type ApiKeyExpiration,
	apiKeyGrantSchema,
	apiKeyScopeSchema,
	EXPIRATION_PRESET_DAYS,
	MAX_RATE_LIMIT_REQUESTS,
	MAX_RATE_LIMIT_WINDOW_SECONDS,
	type RateLimit,
} from '@templr/auth/api-keys/schemas';
import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/** The longest key name, as the server accepts it. */
export const MAX_API_KEY_NAME_LENGTH = 64;

/** The expiration choices of the create form: a preset, a custom date or never. */
export const EXPIRATION_CHOICES = [...EXPIRATION_PRESET_DAYS.map(days => `${days}` as const), 'date', 'never'] as const;

/** An expiration choice of the create form. */
export type ExpirationChoice = (typeof EXPIRATION_CHOICES)[number];

/** The rate limit windows offered: a second, a minute, an hour and a day. */
export const RATE_LIMIT_WINDOWS = [
	{ seconds: 1, unit: 'second' },
	{ seconds: 60, unit: 'minute' },
	{ seconds: 3600, unit: 'hour' },
	{ seconds: MAX_RATE_LIMIT_WINDOW_SECONDS, unit: 'day' },
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The form value (`YYYY-MM-DD`) of the local day of `date`. */
export function toDateValue(date: Date): string {
	const pad = (value: number) => String(value).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The local midnight of a form value (`YYYY-MM-DD`), or `null` when it is not a date. */
export function fromDateValue(value: string): Date | null {
	const [year, month, day] = value.split('-').map(Number);
	if (!year || !month || !day) return null;
	const date = new Date(year, month - 1, day);
	return Number.isNaN(date.getTime()) ? null : date;
}

/** The form value (`YYYY-MM-DD`) of the local day `days` from today. */
export function dateInputValue(days: number, today: Date = new Date()): string {
	return toDateValue(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days));
}

/** The earliest custom expiration date: tomorrow, so the key lives at least one day. */
export const minExpirationDate = () => dateInputValue(1);

/** The latest custom expiration date: within the 365 days the server allows. */
export const maxExpirationDate = () => dateInputValue(364);

/** The end of the local day of a form value, or `null` when it is not a date. */
function endOfDay(value: string): Date | null {
	const date = fromDateValue(value);
	return date === null ? null : new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);
}

/** The expiration of the create key input, from the form's choice and date. */
export function toExpiration(choice: ExpirationChoice, date: string): ApiKeyExpiration {
	if (choice === 'never') return { kind: 'never' };
	if (choice === 'date') return { date: endOfDay(date) ?? new Date(Number.NaN), kind: 'date' };
	const days = EXPIRATION_PRESET_DAYS.find(preset => `${preset}` === choice) ?? EXPIRATION_PRESET_DAYS[0];
	return { days, kind: 'days' };
}

/** Create a key: name, scope, grants and expiration. */
export function createApiKeySchema(t: Translator) {
	return z
		.object({
			date: z.string(),
			expiration: z.enum(EXPIRATION_CHOICES),
			grants: z.array(apiKeyGrantSchema),
			name: z
				.string()
				.trim()
				.min(1, { error: t('apiKeys.form.nameRequired') })
				.max(MAX_API_KEY_NAME_LENGTH, { error: t('apiKeys.form.nameTooLong', { max: MAX_API_KEY_NAME_LENGTH }) }),
			scope: apiKeyScopeSchema,
		})
		.superRefine((values, context) => {
			if (values.expiration !== 'date') return;
			const date = endOfDay(values.date);
			const min = endOfDay(minExpirationDate());
			const max = endOfDay(maxExpirationDate());
			if (date === null || min === null || max === null || date < min || date > max) {
				context.addIssue({ code: 'custom', message: t('apiKeys.form.dateInvalid'), path: ['date'] });
			}
		});
}

/** Values of the create key form. */
export type CreateApiKeyValues = z.infer<ReturnType<typeof createApiKeySchema>>;

/** Set a key's rate limit: off, or at most a number of requests per window. */
export function rateLimitFormSchema(t: Translator) {
	return z
		.object({
			enabled: z.boolean(),
			maxRequests: z.string(),
			windowSeconds: z.string(),
		})
		.superRefine((values, context) => {
			if (!values.enabled) return;
			const max = Number(values.maxRequests);
			if (!Number.isInteger(max) || max < 1 || max > MAX_RATE_LIMIT_REQUESTS) {
				context.addIssue({ code: 'custom', message: t('apiKeys.rateLimit.maxInvalid', { max: MAX_RATE_LIMIT_REQUESTS }), path: ['maxRequests'] });
			}
		});
}

/** Values of the rate limit form, as the inputs hold them. */
export type RateLimitValues = z.infer<ReturnType<typeof rateLimitFormSchema>>;

/** The rate limit of validated form values. */
export function toRateLimit(values: RateLimitValues): RateLimit {
	return values.enabled ? { enabled: true, maxRequests: Number(values.maxRequests), windowSeconds: Number(values.windowSeconds) } : { enabled: false };
}

/** Whether `expiresAt` has passed. */
export function isExpired(expiresAt: Date | null, now: Date = new Date()): boolean {
	return expiresAt !== null && expiresAt.getTime() <= now.getTime();
}

/** Whether `expiresAt` comes within the next week. */
export function expiresSoon(expiresAt: Date | null, now: Date = new Date()): boolean {
	return expiresAt !== null && !isExpired(expiresAt, now) && expiresAt.getTime() - now.getTime() < 7 * DAY_MS;
}
