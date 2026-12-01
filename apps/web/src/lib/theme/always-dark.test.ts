import { describe, expect, test } from 'bun:test';
import { isAlwaysDarkPath } from './always-dark';

describe('isAlwaysDarkPath', () => {
	test('matches the auth and legal pages with or without a locale', () => {
		expect(isAlwaysDarkPath('/auth/sign-in')).toBe(true);
		expect(isAlwaysDarkPath('/es/auth/verify')).toBe(true);
		expect(isAlwaysDarkPath('/terms')).toBe(true);
		expect(isAlwaysDarkPath('/en/privacy')).toBe(true);
	});

	test('ignores other pages', () => {
		expect(isAlwaysDarkPath('/')).toBe(false);
		expect(isAlwaysDarkPath('/es')).toBe(false);
		expect(isAlwaysDarkPath('/authors')).toBe(false);
		expect(isAlwaysDarkPath('/templates/terms')).toBe(false);
	});
});
