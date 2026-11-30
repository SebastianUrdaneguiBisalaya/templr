import { describe, expect, mock, test } from 'bun:test';

// `list.ts` imports the database client, which needs the environment; only the mapping is tested here.
mock.module('@templr/database', () => ({ db: {} }));

const { toApiKeySummary } = await import('./list');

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
