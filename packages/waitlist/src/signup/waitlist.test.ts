import { describe, expect, test } from 'bun:test';
import { success } from '../errors';
import type { RowWriter } from '../sheets/writer';
import { createWaitlist } from './waitlist';

const NOW = new Date('2026-01-02T03:04:05.000Z');

function setup() {
	const rows: (readonly string[])[] = [];
	const writer: RowWriter = {
		append: values => {
			rows.push(values);
			return Promise.resolve(success(null));
		},
	};
	return { rows, waitlist: createWaitlist(writer, { now: () => NOW, rateLimit: { max: 2, windowMs: 1000 } }) };
}

describe('createWaitlist', () => {
	test('stores a normalized row', async () => {
		const { rows, waitlist } = setup();
		const result = await waitlist.join({ email: ' Ada@Example.com ', locale: 'es', name: ' Ada ' }, 'a');
		expect(result.ok).toBe(true);
		expect(rows).toEqual([[NOW.toISOString(), 'ada@example.com', 'Ada', 'es']]);
	});

	test('neutralizes formulas', async () => {
		const { rows, waitlist } = setup();
		await waitlist.join({ email: 'ada@example.com', name: '=IMPORTXML("x")' }, 'a');
		expect(rows[0]?.[2]).toBe('\'=IMPORTXML("x")');
	});

	test('rejects an invalid email', async () => {
		const { rows, waitlist } = setup();
		const result = await waitlist.join({ email: 'nope' }, 'a');
		expect(result.ok === false && result.error.code).toBe('validation_error');
		expect(rows).toEqual([]);
	});

	test('ignores a filled honeypot', async () => {
		const { rows, waitlist } = setup();
		const result = await waitlist.join({ email: 'ada@example.com', website: 'https://spam.example' }, 'a');
		expect(result.ok).toBe(true);
		expect(rows).toEqual([]);
	});

	test('limits each caller', async () => {
		const { waitlist } = setup();
		const input = { email: 'ada@example.com' };
		await waitlist.join(input, 'a');
		await waitlist.join(input, 'a');
		const limited = await waitlist.join(input, 'a');
		expect(limited.ok === false && limited.error.code).toBe('rate_limited');
		expect((await waitlist.join(input, 'b')).ok).toBe(true);
	});
});
