import { describe, expect, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import type { Component } from '@templr/components';
import { ComponentsError } from '@templr/components/errors';
import { type ComponentsApi, componentOperations } from './operations';

const USER_ID = 'user-from-session';
const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const COMPONENT_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';

const component: Component = {
	createdAt: new Date('2026-12-02T00:00:00Z'),
	document: { content: [{ type: 'paragraph' }], type: 'doc' },
	id: COMPONENT_ID,
	name: 'Footer',
	updatedAt: new Date('2026-12-02T00:00:00Z'),
	workspaceId: WORKSPACE_ID,
};

/** The role of the session user in each workspace; any other workspace is not accessible. */
const ROLES: Readonly<Record<string, 'editor' | 'viewer'>> = { [OTHER_WORKSPACE_ID]: 'viewer', [WORKSPACE_ID]: 'editor' };

const notFound = () => ({ error: new ComponentsError('not_found', 'Component not found.'), ok: false as const });
const forbidden = () => ({ error: new ComponentsError('forbidden', 'You cannot change components in this workspace.'), ok: false as const });

/** A fake `@templr/components` that mirrors its access rules and records every user id it gets. */
function fakeComponents(calls: string[]): ComponentsApi {
	const access = (userId: string, workspaceId: string, write: boolean) => {
		calls.push(userId);
		const role = ROLES[workspaceId];
		if (role === undefined) return notFound();
		if (write && role === 'viewer') return forbidden();
		return undefined;
	};
	const found = (componentId: string) => (componentId === COMPONENT_ID ? undefined : notFound());
	return {
		createComponent: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: component, ok: true }),
		deleteComponent: (userId, workspaceId, componentId) => Promise.resolve(access(userId, workspaceId, true) ?? found(componentId) ?? { data: { id: componentId }, ok: true }),
		getComponent: (userId, workspaceId, componentId) => Promise.resolve(access(userId, workspaceId, false) ?? found(componentId) ?? { data: component, ok: true }),
		listComponents: (userId, workspaceId, query) => Promise.resolve(access(userId, workspaceId, false) ?? { data: { items: [component], nextCursor: null, total: query.limit }, ok: true }),
		previewComponent: (userId, workspaceId, componentId) =>
			Promise.resolve(access(userId, workspaceId, false) ?? found(componentId) ?? { data: { html: '<p>Footer</p>', id: componentId, name: 'Footer' }, ok: true }),
		updateComponent: (userId, workspaceId, componentId) =>
			Promise.resolve(access(userId, workspaceId, true) ?? found(componentId) ?? { error: new ComponentsError('database_error', 'update components failed: connection refused'), ok: false }),
	};
}

function setup(signedIn = true) {
	const calls: string[] = [];
	let refreshes = 0;
	const operations = componentOperations({
		components: fakeComponents(calls),
		currentUser: () => Promise.resolve(signedIn ? { data: USER_ID, ok: true } : { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false }),
		refresh: () => {
			refreshes += 1;
		},
	});
	return { calls, operations, refreshes: () => refreshes };
}

describe('component operations', () => {
	test('use the user of the session and refresh the page after a write', async () => {
		const { calls, operations, refreshes } = setup();

		expect(await operations.create(WORKSPACE_ID, { document: component.document, name: 'Footer' })).toEqual({ data: component, ok: true });
		expect(await operations.delete(WORKSPACE_ID, COMPONENT_ID)).toEqual({ data: { id: COMPONENT_ID }, ok: true });
		expect(calls).toEqual([USER_ID, USER_ID]);
		expect(refreshes()).toBe(2);
	});

	test('return unauthorized without a session and never reach the package', async () => {
		const { calls, operations, refreshes } = setup(false);

		expect(await operations.update(WORKSPACE_ID, COMPONENT_ID, { name: 'Header' })).toMatchObject({ error: { code: 'unauthorized' }, ok: false });
		expect(calls).toEqual([]);
		expect(refreshes()).toBe(0);
	});

	test('let viewers read but not write', async () => {
		const { operations, refreshes } = setup();

		expect((await operations.get(OTHER_WORKSPACE_ID, COMPONENT_ID)).ok).toBeTrue();
		expect((await operations.list(OTHER_WORKSPACE_ID)).ok).toBeTrue();
		expect(await operations.preview(OTHER_WORKSPACE_ID, COMPONENT_ID)).toEqual({ data: { html: '<p>Footer</p>', id: COMPONENT_ID, name: 'Footer' }, ok: true });
		for (const result of [
			await operations.create(OTHER_WORKSPACE_ID, { document: component.document, name: 'Nope' }),
			await operations.update(OTHER_WORKSPACE_ID, COMPONENT_ID, { name: 'Nope' }),
			await operations.delete(OTHER_WORKSPACE_ID, COMPONENT_ID),
		]) {
			expect(result).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		}
		expect(refreshes()).toBe(0);
	});

	test('return not_found for a workspace the user cannot access or a missing component', async () => {
		const { operations } = setup();

		expect(await operations.list('11111111-2222-4333-8444-555555555555')).toMatchObject({ error: { code: 'not_found' }, ok: false });
		expect(await operations.get(WORKSPACE_ID, '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d')).toMatchObject({ error: { code: 'not_found' }, ok: false });
		expect(await operations.preview(WORKSPACE_ID, '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d')).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('pass a parsed list query and reject an invalid one before the package', async () => {
		const { calls, operations } = setup();

		expect(await operations.list(WORKSPACE_ID)).toMatchObject({ data: { total: 20 }, ok: true });
		calls.length = 0;
		expect(await operations.list(WORKSPACE_ID, { limit: 0 })).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
		expect(calls).toEqual([]);
	});

	test('hide the message of server errors', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.update(WORKSPACE_ID, COMPONENT_ID, { name: 'Header' })).toEqual({
			error: { code: 'database_error', issues: [], message: 'Something went wrong. Try again later.' },
			ok: false,
		});
		expect(refreshes()).toBe(0);
	});
});
