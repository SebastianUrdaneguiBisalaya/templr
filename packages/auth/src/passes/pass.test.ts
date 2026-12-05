import { describe, expect, test } from 'bun:test';
import { issuePass, verifyPass } from './pass';

const key = { purpose: 'access', secret: 'a-secret-of-at-least-thirty-two-characters' };
const now = new Date('2026-12-04T12:00:00Z');
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);

describe('passes', () => {
	test('verifies a pass for its subject before it expires', () => {
		const pass = issuePass(key, 'user-1', 300, now);
		expect(verifyPass(key, pass, 'user-1', now)).toBe(true);
		expect(verifyPass(key, pass, 'user-1', later(299))).toBe(true);
	});

	test('rejects an expired pass', () => {
		const pass = issuePass(key, 'user-1', 300, now);
		expect(verifyPass(key, pass, 'user-1', later(300))).toBe(false);
	});

	test('rejects a pass of another subject', () => {
		expect(verifyPass(key, issuePass(key, 'user-1', 300, now), 'user-2', now)).toBe(false);
	});

	test('rejects a pass of another secret or purpose', () => {
		const pass = issuePass(key, 'user-1', 300, now);
		expect(verifyPass({ ...key, secret: 'another-secret-of-at-least-thirty-two-chars' }, pass, 'user-1', now)).toBe(false);
		expect(verifyPass({ ...key, purpose: 'other' }, pass, 'user-1', now)).toBe(false);
	});

	test('rejects a tampered or malformed pass', () => {
		const [subject, expiresAt, signature] = issuePass(key, 'user-1', 300, now).split('.');
		expect(verifyPass(key, `${subject}.${Number(expiresAt) + 3600}.${signature}`, 'user-1', now)).toBe(false);
		expect(verifyPass(key, `${subject}.${expiresAt}.${signature}x`, 'user-1', now)).toBe(false);
		expect(verifyPass(key, `${subject}.${expiresAt}`, 'user-1', now)).toBe(false);
		expect(verifyPass(key, `${subject}.soon.${signature}`, 'user-1', now)).toBe(false);
		expect(verifyPass(key, '', 'user-1', now)).toBe(false);
	});
});
