import { describe, expect, test } from 'bun:test';
import { EXPIRATION_PRESET_DAYS, expiresInSeconds } from './expiration';

const DAY = 24 * 60 * 60;
const now = new Date('2026-11-29T10:00:00Z');
const daysFromNow = (days: number) => new Date(now.getTime() + days * DAY * 1000);

describe('expiresInSeconds', () => {
	test('never expires', () => {
		expect(expiresInSeconds({ kind: 'never' }, now)).toEqual({ ok: true, seconds: null });
	});

	test('converts every preset', () => {
		for (const days of EXPIRATION_PRESET_DAYS) expect(expiresInSeconds({ days, kind: 'days' }, now)).toEqual({ ok: true, seconds: days * DAY });
	});

	test('rejects days outside the presets', () => {
		expect(expiresInSeconds({ days: 3 as 7, kind: 'days' }, now)).toEqual({ error: 'invalid', ok: false }); // Cast: simulates untyped client input.
	});

	test('accepts custom dates between 1 and 365 days ahead', () => {
		expect(expiresInSeconds({ date: daysFromNow(1), kind: 'date' }, now)).toEqual({ ok: true, seconds: DAY });
		expect(expiresInSeconds({ date: daysFromNow(365).toISOString(), kind: 'date' }, now)).toEqual({ ok: true, seconds: 365 * DAY });
	});

	test('rejects custom dates too soon, too late or invalid', () => {
		expect(expiresInSeconds({ date: daysFromNow(0.5), kind: 'date' }, now)).toEqual({ error: 'too_soon', ok: false });
		expect(expiresInSeconds({ date: daysFromNow(-1), kind: 'date' }, now)).toEqual({ error: 'too_soon', ok: false });
		expect(expiresInSeconds({ date: daysFromNow(366), kind: 'date' }, now)).toEqual({ error: 'too_late', ok: false });
		expect(expiresInSeconds({ date: 'not a date', kind: 'date' }, now)).toEqual({ error: 'invalid', ok: false });
	});
});
