import { describe, expect, mock, test } from 'bun:test';

// `list.ts` imports the database client, which needs the environment; only the mapping is tested here.
mock.module('@templr/database', () => ({ db: {} }));

const { decodeCursor, pageCursorSchema } = await import('@templr/database/pagination');
const { toApiKeyPage, toApiKeySummary } = await import('./list');

const row = {
	createdAt: new Date('2026-11-30T00:00:00Z'),
	expiresAt: null,
	id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
	lastRequest: null,
	name: 'Production',
	permissions: '{"template":["read","create","update","delete"]}',
	rateLimitEnabled: true,
	rateLimitMax: 100,
	rateLimitTimeWindow: 60_000,
	start: 'tpl_ab',
};

describe('toApiKeySummary', () => {
	test('maps a stored key without exposing it', () => {
		const summary = toApiKeySummary(row);

		expect(summary).toEqual({
			createdAt: row.createdAt,
			expiresAt: null,
			grants: [],
			id: row.id,
			lastUsedAt: null,
			name: 'Production',
			rateLimit: { enabled: true, maxRequests: 100, windowSeconds: 60 },
			scope: 'write',
			start: 'tpl_ab',
		});
		expect(Object.keys(summary)).not.toContain('key');
	});

	test('reads the read scope and a disabled rate limit', () => {
		expect(toApiKeySummary({ ...row, permissions: '{"template":["read"]}', rateLimitEnabled: false })).toMatchObject({ rateLimit: { enabled: false }, scope: 'read' });
	});

	test('treats missing or malformed permissions as no scope', () => {
		expect(toApiKeySummary({ ...row, permissions: null }).scope).toBeNull();
		expect(toApiKeySummary({ ...row, permissions: '{nope' }).scope).toBeNull();
		expect(toApiKeySummary({ ...row, permissions: '{"template":"read"}' }).scope).toBeNull();
	});
});

describe('toApiKeyPage', () => {
	const rowAt = (id: string, cursorAt: string) => ({ ...row, cursorAt, id });
	const newest = rowAt('0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f72', '2026-12-02 10:00:00.123456+00');
	const middle = rowAt('0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f71', '2026-12-01 10:00:00.123456+00');
	const oldest = rowAt('0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70', '2026-11-30 10:00:00.123456+00');

	test('keeps the extra row out and points the cursor at the last key of the page', () => {
		const page = toApiKeyPage([newest, middle, oldest], 2, 3);

		expect(page.items.map(item => item.id)).toEqual([newest.id, middle.id]);
		expect(page.total).toBe(3);
		expect(page.nextCursor && decodeCursor(page.nextCursor, pageCursorSchema)).toEqual({ at: middle.cursorAt, id: middle.id });
	});

	test('has no next page when every key fits, and lists summaries only', () => {
		const page = toApiKeyPage([newest, middle], 2, 2);

		expect(page.nextCursor).toBeNull();
		expect(page.items[0]).toEqual(toApiKeySummary(newest));
		expect(Object.keys(page.items[0] ?? {})).not.toContain('cursorAt');
	});
});
