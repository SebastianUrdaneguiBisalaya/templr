import { describe, expect, mock, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import type { WorkspacePermission } from '@templr/auth/permissions';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const TEMPLATE_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';

const template = {
	createdAt: new Date('2026-11-30T00:00:00Z'),
	document: { content: [{ content: [{ attrs: { fallback: 'friend', key: 'name' }, type: 'variable' }], type: 'paragraph' }], type: 'doc' as const },
	id: TEMPLATE_ID,
	name: 'Welcome',
	updatedAt: new Date('2026-11-30T00:00:00Z'),
	workspaceId: WORKSPACE_ID,
};

/** The keys the fake `requireApiKey` knows: their workspace and the template actions their scope grants. */
const KEYS: Readonly<Record<string, { readonly actions: readonly string[]; readonly workspaceId: string }>> = {
	'other-workspace-key': { actions: ['read'], workspaceId: OTHER_WORKSPACE_ID },
	'read-key': { actions: ['read'], workspaceId: WORKSPACE_ID },
};

const requested: WorkspacePermission[] = [];

// The real `requireApiKey` verifies keys through Better Auth and its database; tests replace it.
function verifyKey(headers: Headers, permission: WorkspacePermission) {
	requested.push(permission);
	const key = headers.get('x-api-key');
	if (key === 'limited-key') return { error: new AuthError('rate_limited', 'Rate limit exceeded. Try again later.', undefined, 30), ok: false };
	const known = key === null ? undefined : KEYS[key];
	if (known === undefined) return { error: new AuthError('unauthorized', 'Invalid or expired API key.'), ok: false };
	const granted = (permission.template ?? []).every(action => known.actions.includes(action));
	if (!granted) return { error: new AuthError('forbidden', 'This API key does not allow this action.'), ok: false };
	return { data: { keyId: 'key', scope: 'read', workspaceId: known.workspaceId }, ok: true };
}
mock.module('@templr/auth', () => ({
	requireApiKey: (headers: Headers, permission: WorkspacePermission) => Promise.resolve(verifyKey(headers, permission)),
	// Imported by `@templr/templates`; the session routes are not under test.
	requireWorkspaceAccess: () => Promise.resolve({ error: new AuthError('not_found', 'Workspace not found.'), ok: false }),
}));
mock.module('@templr/database', () => ({ db: {} }));

const actual = await import('@templr/templates');
const notFound = () => ({ error: new actual.TemplatesError('not_found', 'Template not found.'), ok: false });

// The templates are read from the database; tests replace the reads with an in-memory template.
mock.module('@templr/templates', () => ({
	...actual,
	readTemplate: (workspaceId: string, templateId: string) => Promise.resolve(workspaceId === WORKSPACE_ID && templateId === TEMPLATE_ID ? { data: template, ok: true } : notFound()),
	readTemplates: (workspaceId: string) =>
		Promise.resolve({ data: { items: workspaceId === WORKSPACE_ID ? [template] : [], nextCursor: null, total: workspaceId === WORKSPACE_ID ? 1 : 0 }, ok: true }),
	renderStoredTemplate: async (workspaceId: string, templateId: string, values?: Record<string, string>) =>
		workspaceId === WORKSPACE_ID && templateId === TEMPLATE_ID ? await actual.renderTemplate({ document: template.document, values }) : notFound(),
}));

const list = await import('./route');
const get = await import('./[id]/route');
const render = await import('./[id]/render/route');

const headers = (key?: string): HeadersInit => (key === undefined ? {} : { 'x-api-key': key });
// Next.js builds the route context; the routes only read `params`, so tests pass just that.
const templateContext = (id: string): RouteContext<'/api/v1/templates/[id]'> => ({ params: Promise.resolve({ id }) });
const renderContext = (id: string): RouteContext<'/api/v1/templates/[id]/render'> => ({ params: Promise.resolve({ id }) });

const listTemplates = (key?: string, search = '') => list.GET(new Request(`http://localhost/api/v1/templates${search}`, { headers: headers(key) }));
const getTemplate = (key?: string, id = TEMPLATE_ID) => get.GET(new Request(`http://localhost/api/v1/templates/${id}`, { headers: headers(key) }), templateContext(id));
const renderTemplate = (key?: string, body?: string, id = TEMPLATE_ID) =>
	render.POST(new Request(`http://localhost/api/v1/templates/${id}/render`, { body, headers: headers(key), method: 'POST' }), renderContext(id));

describe('authentication', () => {
	test('every endpoint rejects requests without an api key with 401', async () => {
		for (const response of [await listTemplates(), await getTemplate(), await renderTemplate()]) {
			expect(response.status).toBe(401);
			expect((await response.json()).error.code).toBe('unauthorized');
		}
	});

	test('rejects unknown or expired keys with 401', async () => {
		expect((await getTemplate('expired-key')).status).toBe(401);
	});
});

describe('scopes', () => {
	test('every endpoint only requires template:read', async () => {
		requested.length = 0;
		await listTemplates('read-key');
		await getTemplate('read-key');
		await renderTemplate('read-key', '{}');
		expect(requested).toEqual([{ template: ['read'] }, { template: ['read'] }, { template: ['read'] }]);
	});
});

describe('rate limits', () => {
	test('returns 429 with Retry-After when the key is over its limit', async () => {
		const response = await listTemplates('limited-key');
		expect(response.status).toBe(429);
		expect(response.headers.get('Retry-After')).toBe('30');
		expect((await response.json()).error.code).toBe('rate_limited');
	});
});

describe('GET /api/v1/templates', () => {
	test('lists the templates of the key workspace', async () => {
		const response = await listTemplates('read-key');
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.total).toBe(1);
		expect(body.items[0].id).toBe(TEMPLATE_ID);
	});

	test('rejects an invalid limit with 400', async () => {
		const response = await listTemplates('read-key', '?limit=0');
		expect(response.status).toBe(400);
		expect((await response.json()).error.code).toBe('invalid_input');
	});

	test('rejects a malformed cursor with 400', async () => {
		expect((await listTemplates('read-key', '?cursor=nope')).status).toBe(400);
	});
});

describe('GET /api/v1/templates/:id', () => {
	test('returns a template of the key workspace', async () => {
		const response = await getTemplate('read-key');
		expect(response.status).toBe(200);
		expect((await response.json()).document.type).toBe('doc');
	});

	test('returns 404 for a template of another workspace', async () => {
		const response = await getTemplate('other-workspace-key');
		expect(response.status).toBe(404);
		expect((await response.json()).error.code).toBe('not_found');
	});

	test('returns 404 for a missing template', async () => {
		expect((await getTemplate('read-key', OTHER_WORKSPACE_ID)).status).toBe(404);
	});
});

describe('POST /api/v1/templates/:id/render', () => {
	test('renders html and text with the given values', async () => {
		const response = await renderTemplate('read-key', JSON.stringify({ values: { name: 'Jane' } }));
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.html).toStartWith('<!DOCTYPE html');
		expect(body.text).toContain('Jane');
	});

	test('uses the fallback without a body', async () => {
		const response = await renderTemplate('read-key');
		expect((await response.json()).text).toContain('friend');
	});

	test('rejects invalid values and invalid json with 400', async () => {
		expect((await renderTemplate('read-key', JSON.stringify({ values: { name: 42 } }))).status).toBe(400);
		expect((await renderTemplate('read-key', '{nope')).status).toBe(400);
	});

	test('returns 404 for a template of another workspace', async () => {
		expect((await renderTemplate('other-workspace-key', '{}')).status).toBe(404);
	});
});
