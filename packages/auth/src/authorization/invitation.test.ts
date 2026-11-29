import { describe, expect, test } from 'bun:test';
import { invitationSubject, invitationText, invitationUrl } from './invitation';

describe('invitationUrl', () => {
	test('builds the accept link from the base URL', () => {
		expect(invitationUrl('https://templr.example.com', 'abc-123')).toBe('https://templr.example.com/auth/accept-invitation/abc-123');
		expect(invitationUrl('http://localhost:3000/', 'a/b')).toBe('http://localhost:3000/auth/accept-invitation/a%2Fb');
	});
});

describe('invitation email', () => {
	const details = { expiresAt: new Date('2026-12-06T10:00:00Z'), inviterName: 'Jane', role: 'editor', url: 'https://templr.example.com/auth/accept-invitation/abc', workspaceName: 'Acme' };

	test('names the inviter and the workspace', () => {
		expect(invitationSubject(details)).toBe('Jane invited you to Acme on Templr');
	});

	test('includes the role, the link and the expiration', () => {
		const text = invitationText(details);
		expect(text).toContain('join the Acme workspace on Templr as editor');
		expect(text).toContain('Accept the invitation: https://templr.example.com/auth/accept-invitation/abc');
		expect(text).toContain('Sun, 06 Dec 2026 10:00:00 GMT');
	});
});
