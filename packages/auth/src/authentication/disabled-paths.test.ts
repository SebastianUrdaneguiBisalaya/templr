import { describe, expect, test } from 'bun:test';
import { DISABLED_AUTH_PATHS } from './disabled-paths';

describe('DISABLED_AUTH_PATHS', () => {
	test('turns off every API key client endpoint that manages keys', () => {
		expect(DISABLED_AUTH_PATHS).toEqual(expect.arrayContaining(['/api-key/create', '/api-key/delete', '/api-key/list', '/api-key/update']));
	});

	test('turns off password resets, since there are no passwords', () => {
		expect(DISABLED_AUTH_PATHS).toEqual(expect.arrayContaining(['/email-otp/request-password-reset', '/email-otp/reset-password', '/forget-password/email-otp']));
	});

	test('turns off client profile and email changes', () => {
		expect(DISABLED_AUTH_PATHS).toEqual(expect.arrayContaining(['/update-user', '/change-email']));
	});

	test('turns off the organization endpoints that create workspaces or add editors, so the plan quotas cannot be bypassed', () => {
		expect(DISABLED_AUTH_PATHS).toEqual(expect.arrayContaining(['/organization/create', '/organization/invite-member', '/organization/update-member-role']));
	});

	test('turns off OAuth client and consent management, so revoking an app always revokes its tokens', () => {
		expect(DISABLED_AUTH_PATHS).toEqual(expect.arrayContaining(['/oauth2/create-client', '/oauth2/delete-consent', '/oauth2/update-consent', '/token']));
		expect(DISABLED_AUTH_PATHS).not.toContain('/oauth2/register');
		expect(DISABLED_AUTH_PATHS).not.toContain('/oauth2/consent');
	});

	test('keeps verification available to the server', () => {
		expect(DISABLED_AUTH_PATHS).not.toContain('/api-key/verify');
	});
});
