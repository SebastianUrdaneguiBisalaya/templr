import { describe, expect, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import type { Template } from '@templr/templates';
import { TemplatesError } from '@templr/templates/errors';
import { fakeQuotas } from '../actions/fake-quotas';
import { SERVER_ERROR_MESSAGE } from '../actions/result';
import { type TemplateOperationsDeps, type TemplatesApi, templateOperations } from './operations';

const USER_ID = 'user-from-session';
const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const TEMPLATE_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';

const template: Template = {
	brandKitId: null,
	createdAt: new Date('2026-11-30T00:00:00Z'),
	document: { content: [], type: 'doc' },
	id: TEMPLATE_ID,
	name: 'Welcome',
	updatedAt: new Date('2026-11-30T00:00:00Z'),
	workspaceId: WORKSPACE_ID,
};

/** The role of the session user in each workspace; any other workspace is not accessible. */
const ROLES: Readonly<Record<string, 'editor' | 'viewer'>> = { [OTHER_WORKSPACE_ID]: 'viewer', [WORKSPACE_ID]: 'editor' };

const notFound = () => ({ error: new TemplatesError('not_found', 'Template not found.'), ok: false as const });
const forbidden = () => ({ error: new TemplatesError('forbidden', 'You cannot change templates in this workspace.'), ok: false as const });

/**
 * A fake `@templr/templates` that mirrors its access rules: unknown workspaces
 * and templates are `not_found`, viewers cannot write. Records every user id it gets.
 */
function fakeTemplates(calls: string[]): TemplatesApi {
	const access = (userId: string, workspaceId: string, write: boolean) => {
		calls.push(userId);
		const role = ROLES[workspaceId];
		if (role === undefined) return notFound();
		if (write && role === 'viewer') return forbidden();
		return undefined;
	};
	const found = (templateId: string) => (templateId === TEMPLATE_ID ? undefined : notFound());
	return {
		browseTemplates: (userId, workspaceId, query) =>
			Promise.resolve(
				access(userId, workspaceId, false) ?? { data: { items: query.q === 'missing' ? [] : [{ ...template, latestVersion: null, publishedAt: null }], nextCursor: null, total: 1 }, ok: true }
			),
		createTemplate: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: template, ok: true }),
		importTemplate: (userId, workspaceId) =>
			Promise.resolve(access(userId, workspaceId, true) ?? { data: { report: { darkModeRules: 0, dropped: 0, htmlBlocks: 1, mediaQueries: 0, outlookComments: 0 }, template }, ok: true }),
		deleteTemplate: (userId, workspaceId, templateId) => Promise.resolve(access(userId, workspaceId, true) ?? found(templateId) ?? { data: { id: templateId }, ok: true }),
		getTemplate: (userId, workspaceId, templateId) => Promise.resolve(access(userId, workspaceId, false) ?? found(templateId) ?? { data: template, ok: true }),
		getTemplateVersion: (userId, workspaceId, templateId, version) =>
			Promise.resolve(
				access(userId, workspaceId, false) ??
					found(templateId) ??
					(String(version) === '1' ? { data: { ...template, document: template.document, publishedAt: new Date(), templateId, version: 1 }, ok: true } : notFound())
			),
		listTemplates: (userId, workspaceId, query) => Promise.resolve(access(userId, workspaceId, false) ?? { data: { items: [template], nextCursor: null, total: query.limit }, ok: true }),
		listTemplateVersions: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, false) ?? { data: { items: [], nextCursor: null, total: 0 }, ok: true }),
		listWorkspaceTemplateVariables: (userId, workspaceId, templateId) =>
			Promise.resolve(access(userId, workspaceId, false) ?? found(templateId) ?? { data: [{ fallback: 'Acme', key: 'company' }], ok: true }),
		publishTemplate: (userId, workspaceId) =>
			Promise.resolve(access(userId, workspaceId, true) ?? { error: new TemplatesError('database_error', 'insert into template_versions failed: connection refused'), ok: false }),
		renderWorkspaceTemplate: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, false) ?? { data: { html: '<p>Hi</p>', text: 'Hi' }, ok: true }),
		renderWorkspaceTemplateVersion: (userId, workspaceId, templateId, version) =>
			Promise.resolve(access(userId, workspaceId, false) ?? found(templateId) ?? (String(version) === '1' ? { data: { html: '<p>Hello</p>', text: 'Hello' }, ok: true } : notFound())),
		updateTemplate: (userId, workspaceId, templateId) => Promise.resolve(access(userId, workspaceId, true) ?? found(templateId) ?? { data: template, ok: true }),
	};
}

function setup(signedIn = true, quotas: TemplateOperationsDeps['quotas'] = null) {
	const calls: string[] = [];
	let refreshes = 0;
	const operations = templateOperations({
		quotas,
		currentUser: () => Promise.resolve(signedIn ? { data: USER_ID, ok: true } : { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false }),
		refresh: () => {
			refreshes += 1;
		},
		templates: fakeTemplates(calls),
	});
	return { calls, operations, refreshes: () => refreshes };
}

describe('template operations', () => {
	test('use the user of the session and refresh the page after a write', async () => {
		const { calls, operations, refreshes } = setup();

		const created = await operations.create(WORKSPACE_ID, { document: template.document, name: 'Welcome' });

		expect(created).toEqual({ data: template, ok: true });
		expect(calls).toEqual([USER_ID]);
		expect(refreshes()).toBe(1);
	});

	test('import an HTML email as the session user and refresh the page', async () => {
		const { calls, operations, refreshes } = setup();

		expect(await operations.import(WORKSPACE_ID, { html: '<p>Hi</p>', name: 'Imported' })).toMatchObject({ data: { report: { htmlBlocks: 1 }, template }, ok: true });
		expect(calls).toEqual([USER_ID]);
		expect(refreshes()).toBe(1);
	});

	test('return unauthorized without a session and never reach the package', async () => {
		const { calls, operations, refreshes } = setup(false);

		const result = await operations.update(WORKSPACE_ID, TEMPLATE_ID, { name: 'Renamed' });

		expect(result).toMatchObject({ error: { code: 'unauthorized' }, ok: false });
		expect(calls).toEqual([]);
		expect(refreshes()).toBe(0);
	});

	test('do not let viewers write', async () => {
		const { operations, refreshes } = setup();

		for (const result of [
			await operations.create(OTHER_WORKSPACE_ID, { document: template.document, name: 'Nope' }),
			await operations.import(OTHER_WORKSPACE_ID, { html: '<p>Hi</p>', name: 'Nope' }),
			await operations.update(OTHER_WORKSPACE_ID, TEMPLATE_ID, { name: 'Nope' }),
			await operations.delete(OTHER_WORKSPACE_ID, TEMPLATE_ID),
			await operations.publish(OTHER_WORKSPACE_ID, TEMPLATE_ID),
		]) {
			expect(result).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		}
		expect(refreshes()).toBe(0);
	});

	test('read a published version, also as a viewer', async () => {
		const { operations } = setup();

		expect(await operations.getVersion(OTHER_WORKSPACE_ID, TEMPLATE_ID, '1')).toMatchObject({ data: { version: 1 }, ok: true });
		expect(await operations.getVersion(WORKSPACE_ID, TEMPLATE_ID, 2)).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('browse with a parsed search text', async () => {
		const { operations } = setup();

		expect(await operations.browse(WORKSPACE_ID, { q: '  welcome ' })).toMatchObject({ data: { items: [{ latestVersion: null }] }, ok: true });
		expect(await operations.browse(WORKSPACE_ID, { q: 'missing' })).toMatchObject({ data: { items: [] }, ok: true });
		expect(await operations.browse(WORKSPACE_ID, { limit: 0 })).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
	});

	test('let viewers read and preview', async () => {
		const { operations } = setup();

		expect((await operations.list(OTHER_WORKSPACE_ID)).ok).toBe(true);
		expect((await operations.preview(OTHER_WORKSPACE_ID, TEMPLATE_ID, { name: 'Jane' })).ok).toBe(true);
		expect(await operations.variables(OTHER_WORKSPACE_ID, TEMPLATE_ID)).toEqual({ data: [{ fallback: 'Acme', key: 'company' }], ok: true });
		expect(await operations.previewVersion(OTHER_WORKSPACE_ID, TEMPLATE_ID, 1, { name: 'Jane' })).toMatchObject({ data: { text: 'Hello' }, ok: true });
		expect(await operations.previewVersion(OTHER_WORKSPACE_ID, TEMPLATE_ID, 2)).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('return not_found for a workspace the user cannot access', async () => {
		const { operations } = setup();
		const unknownWorkspace = '11111111-2222-4333-8444-555555555555';

		expect(await operations.get(unknownWorkspace, TEMPLATE_ID)).toMatchObject({ error: { code: 'not_found' }, ok: false });
		expect(await operations.delete(unknownWorkspace, TEMPLATE_ID)).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('reject arguments of the wrong shape with invalid_input', async () => {
		const { calls, operations } = setup();
		// Server Actions receive whatever the client sends; `Reflect.apply` sends a number where the types expect a string.
		expect(await Reflect.apply(operations.get, undefined, [42, TEMPLATE_ID])).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
		expect(await operations.list(WORKSPACE_ID, { limit: 0 })).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
		expect(calls).toEqual([]);
	});

	test('apply the default page size when no query is given', async () => {
		const { operations } = setup();

		expect(await operations.list(WORKSPACE_ID)).toMatchObject({ data: { total: 20 }, ok: true });
	});

	test('hide the message of server errors', async () => {
		const { operations, refreshes } = setup();

		const result = await operations.publish(WORKSPACE_ID, TEMPLATE_ID);

		expect(result).toEqual({ error: { code: 'database_error', issues: [], message: SERVER_ERROR_MESSAGE }, ok: false });
		expect(refreshes()).toBe(0);
	});
});

describe('template quotas', () => {
	test('create and import check the templates quota of the workspace for the session user', async () => {
		const { calls, quotas } = fakeQuotas();
		const { operations } = setup(true, quotas);

		expect(await operations.create(WORKSPACE_ID, { document: template.document, name: 'Welcome' })).toMatchObject({ ok: true });
		expect(calls).toEqual([{ caller: { userId: USER_ID }, check: 'checkTemplate', subject: WORKSPACE_ID }]);
	});

	test('over the quota nothing is created and quota_exceeded is returned', async () => {
		const { quotas } = fakeQuotas({ exceeded: ['checkTemplate'] });
		const { calls, operations, refreshes } = setup(true, quotas);

		expect(await operations.create(WORKSPACE_ID, { document: template.document, name: 'Welcome' })).toMatchObject({ error: { code: 'quota_exceeded' }, ok: false });
		expect(await operations.import(WORKSPACE_ID, { html: '<p>Hi</p>', name: 'Imported' })).toMatchObject({ error: { code: 'quota_exceeded' }, ok: false });
		expect(calls).toEqual([]);
		expect(refreshes()).toBe(0);
	});
});
