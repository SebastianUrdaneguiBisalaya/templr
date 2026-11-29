import { describe, expect, test } from 'bun:test';
import { fromKeyFields, fromSettingsColumns, NO_RATE_LIMIT, rateLimitSchema, toKeyFields, toSettingsColumns } from './rate-limit';

const limit = { enabled: true, maxRequests: 1000, windowSeconds: 60 } as const;

describe('rateLimitSchema', () => {
	test('accepts no limit and valid limits', () => {
		expect(rateLimitSchema.safeParse(NO_RATE_LIMIT).success).toBe(true);
		expect(rateLimitSchema.safeParse(limit).success).toBe(true);
		expect(rateLimitSchema.safeParse({ enabled: true, maxRequests: 1, windowSeconds: 86_400 }).success).toBe(true);
	});

	test('rejects out-of-range or incomplete limits', () => {
		for (const value of [
			{ enabled: true, maxRequests: 0, windowSeconds: 60 },
			{ enabled: true, maxRequests: 1.5, windowSeconds: 60 },
			{ enabled: true, maxRequests: 10, windowSeconds: 86_401 },
			{ enabled: true, maxRequests: 10 },
		]) {
			expect(rateLimitSchema.safeParse(value).success).toBe(false);
		}
	});
});

describe('key fields', () => {
	test('converts the window to milliseconds and back', () => {
		expect(toKeyFields(limit)).toEqual({ rateLimitEnabled: true, rateLimitMax: 1000, rateLimitTimeWindow: 60_000 });
		expect(fromKeyFields({ rateLimitEnabled: true, rateLimitMax: 1000, rateLimitTimeWindow: 60_000 })).toEqual(limit);
	});

	test('only turns the limit off when disabled', () => {
		expect(toKeyFields(NO_RATE_LIMIT)).toEqual({ rateLimitEnabled: false });
	});

	test('treats disabled or incomplete keys as unlimited', () => {
		expect(fromKeyFields({ rateLimitEnabled: false, rateLimitMax: 10, rateLimitTimeWindow: 1000 })).toEqual(NO_RATE_LIMIT);
		expect(fromKeyFields({ rateLimitEnabled: true, rateLimitMax: null, rateLimitTimeWindow: 1000 })).toEqual(NO_RATE_LIMIT);
	});
});

describe('settings columns', () => {
	test('round-trips a limit', () => {
		expect(fromSettingsColumns(toSettingsColumns(limit))).toEqual(limit);
		expect(toSettingsColumns(NO_RATE_LIMIT)).toEqual({ rateLimitEnabled: false, rateLimitMax: null, rateLimitWindowSeconds: null });
	});

	test('defaults to no limit without settings', () => {
		expect(fromSettingsColumns(undefined)).toEqual(NO_RATE_LIMIT);
	});
});
