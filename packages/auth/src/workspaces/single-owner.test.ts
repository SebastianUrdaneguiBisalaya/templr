import { describe, expect, test } from 'bun:test';
import { roleChangeRefusal } from './single-owner';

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
