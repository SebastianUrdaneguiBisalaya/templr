import { describe, expect, test } from 'bun:test';
import { roleChangeRefusal, transferRefusal } from './single-owner';

describe('roleChangeRefusal', () => {
	test('allows changing the role of another member who is not the owner', () => {
		expect(roleChangeRefusal('caller', { role: 'editor', userId: 'other' })).toBeNull();
		expect(roleChangeRefusal('caller', { role: 'admin', userId: 'other' })).toBeNull();
	});

	test('refuses changing your own role', () => {
		expect(roleChangeRefusal('caller', { role: 'admin', userId: 'caller' })).toBe('You cannot change your own role.');
	});

	test("refuses changing the owner's role, also when stored with other roles", () => {
		expect(roleChangeRefusal('caller', { role: 'owner', userId: 'other' })).toBe("The owner's role cannot change; transfer the workspace instead.");
		expect(roleChangeRefusal('caller', { role: 'admin,owner', userId: 'other' })).not.toBeNull();
	});
});

describe('transferRefusal', () => {
	test('lets the owner transfer to another member', () => {
		expect(transferRefusal('owner', ['owner'], { role: 'editor', userId: 'other' })).toBeNull();
	});

	test('refuses anyone but the owner, admins included', () => {
		expect(transferRefusal('admin', ['admin'], { role: 'editor', userId: 'other' })).toBe('Only the owner can transfer the workspace.');
	});

	test('refuses transferring to yourself', () => {
		expect(transferRefusal('owner', ['owner'], { role: 'owner', userId: 'owner' })).toBe('You already own this workspace.');
	});
});
