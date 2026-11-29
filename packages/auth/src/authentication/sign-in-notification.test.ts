import { describe, expect, test } from 'bun:test';
import { NEW_ACCOUNT_WINDOW_MS, shouldNotifySignIn, signInNotificationText } from './sign-in-notification';

describe('shouldNotifySignIn', () => {
	const createdAt = new Date('2026-11-29T10:00:00Z');

	test('skips the session created by the sign-up', () => {
		expect(shouldNotifySignIn(createdAt, new Date(createdAt.getTime() + 2_000))).toBe(false);
		expect(shouldNotifySignIn(createdAt, new Date(createdAt.getTime() + NEW_ACCOUNT_WINDOW_MS))).toBe(false);
	});

	test('notifies later sign-ins', () => {
		expect(shouldNotifySignIn(createdAt, new Date(createdAt.getTime() + NEW_ACCOUNT_WINDOW_MS + 1))).toBe(true);
	});
});

describe('signInNotificationText', () => {
	test('includes the known details only', () => {
		const at = new Date('2026-11-29T10:00:00Z');
		expect(signInNotificationText('Jane', { at, ipAddress: '203.0.113.7', userAgent: null })).toBe(
			[
				'Hi Jane,',
				'',
				'Your Templr account was just signed in.',
				'',
				'Time: Sun, 29 Nov 2026 10:00:00 GMT',
				'IP address: 203.0.113.7',
				'',
				'If this was not you, sign out of every session and contact your workspace administrator.',
			].join('\n')
		);
	});
});
