import { describe, expect, test } from 'bun:test';
import { googleClientOf, googleEnvSchema } from './google';

describe('googleClientOf', () => {
	test('returns the client when both variables are set', () => {
		const env = googleEnvSchema.parse({ GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' });
		expect(googleClientOf(env)).toEqual({ clientId: 'id', clientSecret: 'secret' });
	});

	test('is disabled when both are missing or empty', () => {
		expect(googleClientOf(googleEnvSchema.parse({}))).toBeUndefined();
		expect(googleClientOf(googleEnvSchema.parse({ GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '' }))).toBeUndefined();
	});

	test('rejects only one of the two', () => {
		expect(googleEnvSchema.safeParse({ GOOGLE_CLIENT_ID: 'id' }).success).toBe(false);
		expect(googleEnvSchema.safeParse({ GOOGLE_CLIENT_SECRET: 'secret' }).success).toBe(false);
	});
});
