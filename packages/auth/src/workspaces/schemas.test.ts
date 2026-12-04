import { describe, expect, test } from 'bun:test';
import { assignableRoleSchema, createWorkspaceInputSchema, inviteMemberInputSchema, slugFor, updateWorkspaceInputSchema, workspaceRoleSchema } from './schemas';

describe('slugFor', () => {
	test('turns a name into a lowercase ASCII slug with the suffix', () => {
		expect(slugFor('Acme Studio', 'abc123')).toBe('acme-studio-abc123');
		expect(slugFor('  Diseño & Café!  ', 'abc123')).toBe('diseno-cafe-abc123');
	});

	test('falls back to workspace when nothing is left of the name', () => {
		expect(slugFor('🙂🙂', 'abc123')).toBe('workspace-abc123');
	});

	test('produces a valid slug with a random suffix by default', () => {
		const slug = slugFor('Acme');
		expect(createWorkspaceInputSchema.safeParse({ name: 'Acme', slug }).success).toBe(true);
		expect(slug).not.toBe(slugFor('Acme'));
	});
});

describe('workspace input', () => {
	test('requires a name and validates the slug', () => {
		expect(createWorkspaceInputSchema.safeParse({ name: '  ' }).success).toBe(false);
		expect(createWorkspaceInputSchema.safeParse({ name: 'Acme', slug: 'Not A Slug' }).success).toBe(false);
		expect(createWorkspaceInputSchema.parse({ name: ' Acme ' })).toEqual({ name: 'Acme' });
	});

	test('rejects an update with nothing to change', () => {
		expect(updateWorkspaceInputSchema.safeParse({}).success).toBe(false);
		expect(updateWorkspaceInputSchema.safeParse({ name: 'Renamed' }).success).toBe(true);
	});
});

describe('invitation input', () => {
	test('accepts only workspace roles and normalizes the email', () => {
		expect(inviteMemberInputSchema.parse({ email: 'Jane@Example.com', role: 'editor' })).toEqual({ email: 'jane@example.com', role: 'editor' });
		expect(inviteMemberInputSchema.safeParse({ email: 'jane@example.com', role: 'member' }).success).toBe(false);
		expect(inviteMemberInputSchema.safeParse({ email: 'not-an-email', role: 'viewer' }).success).toBe(false);
		expect(workspaceRoleSchema.options).toEqual(['owner', 'admin', 'editor', 'viewer']);
	});

	test('never invites an owner: a workspace has a single owner', () => {
		expect(inviteMemberInputSchema.safeParse({ email: 'jane@example.com', role: 'owner' }).success).toBe(false);
		expect(assignableRoleSchema.options).toEqual(['admin', 'editor', 'viewer']);
		expect(assignableRoleSchema.safeParse('owner').success).toBe(false);
	});
});
