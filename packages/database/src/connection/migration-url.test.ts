import { describe, expect, test } from 'bun:test';
import { resolveMigrationUrl } from './migration-url';

const POOLED = 'postgres://user:secret@ep-example-pooler.neon.tech/templr';
const DIRECT = 'postgres://user:secret@ep-example.neon.tech/templr';

describe('resolveMigrationUrl', () => {
	test('prefers the direct URL', () => {
		expect(resolveMigrationUrl({ DATABASE_DIRECT_URL: DIRECT, DATABASE_URL: POOLED })).toBe(DIRECT);
	});

	test('falls back to DATABASE_URL when the direct URL is unset or empty', () => {
		expect(resolveMigrationUrl({ DATABASE_URL: POOLED })).toBe(POOLED);
		expect(resolveMigrationUrl({ DATABASE_DIRECT_URL: '', DATABASE_URL: POOLED })).toBe(POOLED);
	});

	test('is undefined when neither is set', () => {
		expect(resolveMigrationUrl({})).toBeUndefined();
		expect(resolveMigrationUrl({ DATABASE_DIRECT_URL: '', DATABASE_URL: '' })).toBeUndefined();
	});
});
