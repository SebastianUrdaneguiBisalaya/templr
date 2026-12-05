import { describe, expect, mock, test } from 'bun:test';
import type { AuditActor } from '@templr/audit/events';
import { AuthError } from '@templr/auth/errors';
import type { WorkspacePermission } from '@templr/auth/permissions';
import type { TemplateDocument, TemplateVariableChange, WriteTemplateChanges, WriteTemplateInput } from '@templr/templates/schemas';

process.env.BETTER_AUTH_URL ??= 'https://app.example.com';
const APP_URL = new URL(process.env.BETTER_AUTH_URL).origin;

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const TEMPLATE_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';
const UNPUBLISHED_ID = '1f2e3d4c-5b6a-4978-8a6b-5c4d3e2f1a0b';
const WITH_COMPONENT_ID = '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a';
const CREATED_ID = '4e5f6a7b-8c9d-4e0f-9a1b-2c3d4e5f6a7b';

const greeting = (word: string, fallback = 'friend') => ({
	content: [
		{
			content: [
				{ text: `${word} `, type: 'text' },
				{ attrs: { fallback, key: 'name' }, type: 'variable' },
			],
			type: 'paragraph',
		},
	],
	type: 'doc' as const,
});

/** The drafts say "Hi" with the fallback "there"; the published version says "Hello" with "friend", so tests can tell which one was served. */
const draft = (id: string) => ({
	createdAt: new Date('2026-11-30T00:00:00Z'),
	document: greeting('Hi', 'there'),
	id,
	name: 'Welcome draft',
	updatedAt: new Date('2026-11-30T00:00:00Z'),
	workspaceId: WORKSPACE_ID,
});
const drafts = [draft(TEMPLATE_ID), draft(UNPUBLISHED_ID)];

/** A component of the workspace with its own variable, and a draft that inserts it. */
const FOOTER_ID = '3c2b1a0f-9e8d-4c7b-8a69-5f4e3d2c1b0a';
const footer = { content: [{ content: [{ attrs: { fallback: 'Acme', key: 'company' }, type: 'variable' }], type: 'paragraph' }], type: 'doc' as const };
const withComponent = {
	...draft(WITH_COMPONENT_ID),
	document: { ...greeting('Hi', 'there'), content: [...greeting('Hi', 'there').content, { attrs: { componentId: FOOTER_ID }, type: 'component' }] },
};
const published = {
	document: greeting('Hello'),
	id: '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d',
	name: 'Welcome',
	publishedAt: new Date('2026-11-30T00:00:00Z'),
	templateId: TEMPLATE_ID,
	version: 2,
	workspaceId: WORKSPACE_ID,
};

/** The keys the fake `requireApiKey` knows: their workspace and the template actions their scope grants. */
const KEYS: Readonly<Record<string, { readonly actions: readonly string[]; readonly workspaceId: string }>> = {
	'other-workspace-key': { actions: ['read'], workspaceId: OTHER_WORKSPACE_ID },
	'read-key': { actions: ['read'], workspaceId: WORKSPACE_ID },
	'write-key': { actions: ['read', 'create', 'update', 'delete'], workspaceId: WORKSPACE_ID },
	'other-workspace-write-key': { actions: ['read', 'create', 'update', 'delete'], workspaceId: OTHER_WORKSPACE_ID },
};

const requested: WorkspacePermission[] = [];
/** The calls to `updateTemplateVariable`: the workspace and the actor it was given. */
const updates: { readonly actor: AuditActor; readonly workspaceId: string }[] = [];
/** The calls to `insertTemplate` and `saveTemplate`: the workspace and the actor they were given. */
const writes: { readonly actor: AuditActor; readonly workspaceId: string }[] = [];

// The real `requireApiKey` verifies keys through Better Auth and its database; tests replace it.
function verifyKey(headers: Headers, permission: WorkspacePermission) {
	requested.push(permission);
	const key = headers.get('x-api-key');
	if (key === 'limited-key') return { error: new AuthError('rate_limited', 'Rate limit exceeded. Try again later.', undefined, 30), ok: false };
	const known = key === null ? undefined : KEYS[key];
	if (known === undefined) return { error: new AuthError('unauthorized', 'Invalid or expired API key.'), ok: false };
	const granted = (permission.template ?? []).every(action => known.actions.includes(action));
	if (!granted) return { error: new AuthError('forbidden', 'This API key does not allow this action.'), ok: false };
	return { data: { keyId: key, scope: 'read', workspaceId: known.workspaceId }, ok: true };
}
mock.module('@templr/auth', () => ({
	requireApiKey: (headers: Headers, permission: WorkspacePermission) => Promise.resolve(verifyKey(headers, permission)),
	// Imported by `@templr/templates`; the session routes are not under test.
	requireWorkspaceAccess: () => Promise.resolve({ error: new AuthError('not_found', 'Workspace not found.'), ok: false }),
}));
mock.module('@templr/database', () => ({ db: {} }));

const actual = await import('@templr/templates');
// Kept before the mock replaces them: the module namespace is live.
const { insertTemplate: insertStoredTemplate, saveTemplate: saveStoredTemplate } = actual;
const notFound = () => ({ error: new actual.TemplatesError('not_found', 'Template not found.'), ok: false });

const findDraft = (workspaceId: string, templateId: string) => [...drafts, withComponent].find(item => item.workspaceId === workspaceId && item.id === templateId);
const findPublished = (workspaceId: string, templateId: string) => (published.workspaceId === workspaceId && published.templateId === templateId ? published : undefined);
const pageOf = <T>(items: readonly T[]) => ({ data: { items, nextCursor: null, total: items.length }, ok: true });

/** The `order` the last list read was asked for. */
let listedOrder: string | undefined;

// The templates and their versions are read from the database; tests replace the reads with in-memory data.
mock.module('@templr/templates', () => ({
	...actual,
	readPublishedTemplates: (workspaceId: string, query: { readonly order: string }) => {
		listedOrder = query.order;
		return Promise.resolve(pageOf(workspaceId === WORKSPACE_ID ? [published] : []));
	},
	readPublishedVersion: (workspaceId: string, templateId: string) => {
		const found = findPublished(workspaceId, templateId);
		return Promise.resolve(found === undefined ? notFound() : { data: found, ok: true });
	},
	readTemplate: (workspaceId: string, templateId: string) => {
		const found = findDraft(workspaceId, templateId);
		return Promise.resolve(found === undefined ? notFound() : { data: found, ok: true });
	},
	// Only the footer exists, in the workspace of the read keys.
	resolveComponents: (workspaceId: string, document: TemplateDocument) =>
		Promise.resolve({ data: actual.inlineComponents(document, new Map(workspaceId === WORKSPACE_ID ? [[FOOTER_ID, footer]] : [])), ok: true }),
	readTemplates: (workspaceId: string, query: { readonly order: string }) => {
		listedOrder = query.order;
		return Promise.resolve(pageOf(drafts.filter(item => item.workspaceId === workspaceId)));
	},
	renderDraftTemplate: async (workspaceId: string, templateId: string, values?: Record<string, string>) => {
		const found = findDraft(workspaceId, templateId);
		return found === undefined ? notFound() : await actual.renderTemplate({ document: found.document, values });
	},
	renderPublishedTemplate: async (workspaceId: string, templateId: string, values?: Record<string, string>) => {
		const found = findPublished(workspaceId, templateId);
		return found === undefined ? notFound() : await actual.renderTemplate({ document: found.document, values });
	},
	// The real writes validate the input, then store it. There is no database here, so a write that gets
	// that far fails with `database_error`; it is answered from memory instead, keeping the real validation.
	insertTemplate: async (workspaceId: string, input: WriteTemplateInput, actor: AuditActor) => {
		writes.push({ actor, workspaceId });
		const result = await insertStoredTemplate(workspaceId, input, actor);
		if (result.ok || result.error.code !== 'database_error') return result;
		return { data: { ...draft(CREATED_ID), brandKitId: input.brandKitId ?? null, document: input.document, name: input.name, workspaceId }, ok: true };
	},
	saveTemplate: async (workspaceId: string, templateId: string, changes: WriteTemplateChanges, actor: AuditActor) => {
		writes.push({ actor, workspaceId });
		const result = await saveStoredTemplate(workspaceId, templateId, changes, actor);
		if (result.ok || result.error.code !== 'database_error') return result;
		const found = findDraft(workspaceId, templateId);
		return found === undefined ? notFound() : { data: { ...found, brandKitId: null, ...changes }, ok: true };
	},
	updateTemplateVariable: (workspaceId: string, templateId: string, key: string, change: TemplateVariableChange, actor: AuditActor) => {
		updates.push({ actor, workspaceId });
		const found = findDraft(workspaceId, templateId);
		if (found === undefined) return Promise.resolve(notFound());
		const changed = actual.changeTemplateVariable(found.document, key, change);
		return Promise.resolve(changed.ok ? { data: changed.data.variable, ok: true } : changed);
	},
}));

/** The renders left this month on the cloud quotas (`null` is unlimited) and the renders counted. */
const renderQuota: { counted: number; left: number | null } = { counted: 0, left: null };
/** Whether the plan allows no more templates. */
let templatesFull = false;
const actualBilling = await import('@templr/billing');
mock.module('@templr/billing', () => ({
	...actualBilling,
	configuredQuotas: {
		checkTemplate: () => Promise.resolve(templatesFull ? { error: new actualBilling.BillingError('quota_exceeded', 'The plan allows 3 templates.'), ok: false } : { data: null, ok: true }),
		reserveRender: () => {
			if (renderQuota.left !== null && renderQuota.left <= 0) {
				return Promise.resolve({ error: new actualBilling.BillingError('quota_exceeded', 'The plan allows 2 renders per month.'), ok: false });
			}
			renderQuota.counted += 1;
			if (renderQuota.left !== null) renderQuota.left -= 1;
			const release = () => {
				renderQuota.counted -= 1;
				if (renderQuota.left !== null) renderQuota.left += 1;
				return Promise.resolve({ data: null, ok: true });
			};
			return Promise.resolve({ data: { release }, ok: true });
		},
	},
}));

const { V1_ROUTES } = await import('./routes');
const variable = V1_ROUTES['/api/v1/templates/[id]/variables/[key]'];
const list = V1_ROUTES['/api/v1/templates'];
const get = V1_ROUTES['/api/v1/templates/[id]'];
const render = V1_ROUTES['/api/v1/templates/[id]/render'];
const variables = V1_ROUTES['/api/v1/templates/[id]/variables'];

const headers = (key?: string): HeadersInit => (key === undefined ? {} : { 'x-api-key': key });
// Next.js builds the route context; the routes only read `params`, so tests pass just that.
const listContext = { params: Promise.resolve({}) };
const templateContext = (id: string) => ({ params: Promise.resolve({ id }) });
const renderContext = templateContext;

const listTemplates = (key?: string, search = '') => list.GET(new Request(`http://localhost/api/v1/templates${search}`, { headers: headers(key) }), listContext);
const getTemplate = (key?: string, id = TEMPLATE_ID, search = '') => get.GET(new Request(`http://localhost/api/v1/templates/${id}${search}`, { headers: headers(key) }), templateContext(id));
const renderTemplate = (key?: string, body?: string, id = TEMPLATE_ID, search = '') =>
	render.POST(new Request(`http://localhost/api/v1/templates/${id}/render${search}`, { body, headers: headers(key), method: 'POST' }), renderContext(id));
const listVariables = (key?: string, id = TEMPLATE_ID, search = '') =>
	variables.GET(new Request(`http://localhost/api/v1/templates/${id}/variables${search}`, { headers: headers(key) }), templateContext(id));
const variableContext = (id: string, key: string) => ({ params: Promise.resolve({ id, key }) });
const updateVariable = (key?: string, body?: string, id = TEMPLATE_ID, variableKey = 'name') =>
	variable.PATCH(new Request(`http://localhost/api/v1/templates/${id}/variables/${variableKey}`, { body, headers: headers(key), method: 'PATCH' }), variableContext(id, variableKey));
const createTemplate = (key?: string, body?: string) => list.POST(new Request('http://localhost/api/v1/templates', { body, headers: headers(key), method: 'POST' }), listContext);
const updateTemplate = (key?: string, body?: string, id = TEMPLATE_ID) =>
	get.PATCH(new Request(`http://localhost/api/v1/templates/${id}`, { body, headers: headers(key), method: 'PATCH' }), templateContext(id));

/** A document the editor schema rejects: headings go up to level 6. */
const invalidDocument = { content: [{ attrs: { level: 9 }, content: [{ text: 'Hi', type: 'text' }], type: 'heading' }], type: 'doc' };

describe('authentication', () => {
	test('every endpoint rejects requests without an api key with 401', async () => {
		for (const response of [await listTemplates(), await getTemplate(), await renderTemplate(), await listVariables()]) {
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
		await listVariables('read-key');
		expect(requested).toEqual([{ template: ['read'] }, { template: ['read'] }, { template: ['read'] }, { template: ['read'] }]);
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
	test('lists only published templates with their latest version by default', async () => {
		const response = await listTemplates('read-key');
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.total).toBe(1);
		expect(body.items[0].templateId).toBe(TEMPLATE_ID);
		expect(body.items[0].version).toBe(2);
	});

	test('lists every draft with draft=true', async () => {
		const body = await (await listTemplates('read-key', '?draft=true')).json();
		expect(body.total).toBe(2);
		expect(body.items.map((item: { id: string }) => item.id)).toEqual([TEMPLATE_ID, UNPUBLISHED_ID]);
	});

	test('lists newest first by default and oldest first with order=asc', async () => {
		await listTemplates('read-key');
		expect(listedOrder).toBe('desc');
		expect((await listTemplates('read-key', '?order=asc')).status).toBe(200);
		expect(listedOrder).toBe('asc');
		await listTemplates('read-key', '?draft=true&order=asc');
		expect(listedOrder).toBe('asc');
	});

	test('lists nothing for another workspace', async () => {
		expect((await (await listTemplates('other-workspace-key')).json()).total).toBe(0);
	});

	test('rejects an invalid limit, cursor, draft flag or order with 400', async () => {
		const response = await listTemplates('read-key', '?limit=0');
		expect(response.status).toBe(400);
		expect((await response.json()).error.code).toBe('invalid_input');
		expect((await listTemplates('read-key', '?cursor=nope')).status).toBe(400);
		expect((await listTemplates('read-key', '?draft=maybe')).status).toBe(400);
		expect((await listTemplates('read-key', '?order=newest')).status).toBe(400);
	});
});

describe('GET /api/v1/templates/:id', () => {
	test('returns the latest published version by default', async () => {
		const response = await getTemplate('read-key');
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.version).toBe(2);
		expect(body.document).toEqual(greeting('Hello'));
	});

	test('returns the draft with draft=true', async () => {
		const body = await (await getTemplate('read-key', TEMPLATE_ID, '?draft=true')).json();
		expect(body.document).toEqual(greeting('Hi', 'there'));
	});

	test('lists the variables inside the components of the draft', async () => {
		expect(await (await listVariables('read-key', WITH_COMPONENT_ID, '?draft=true')).json()).toEqual({
			items: [
				{ fallback: 'there', key: 'name' },
				{ fallback: 'Acme', key: 'company' },
			],
		});
	});

	test('returns 404 for a template that was never published, unless draft=true', async () => {
		expect((await getTemplate('read-key', UNPUBLISHED_ID)).status).toBe(404);
		expect((await getTemplate('read-key', UNPUBLISHED_ID, '?draft=true')).status).toBe(200);
	});

	test('returns 404 for a template of another workspace', async () => {
		const response = await getTemplate('other-workspace-key');
		expect(response.status).toBe(404);
		expect((await response.json()).error.code).toBe('not_found');
		expect((await getTemplate('other-workspace-key', TEMPLATE_ID, '?draft=true')).status).toBe(404);
	});
});

describe('POST /api/v1/templates/:id/render', () => {
	test('renders the latest published version with the given values', async () => {
		const response = await renderTemplate('read-key', JSON.stringify({ values: { name: 'Jane' } }));
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.html).toStartWith('<!DOCTYPE html');
		expect(body.text).toContain('Hello Jane');
		expect(body.text).not.toContain('Hi Jane');
	});

	test('renders the draft with draft=true', async () => {
		const body = await (await renderTemplate('read-key', JSON.stringify({ values: { name: 'Jane' } }), TEMPLATE_ID, '?draft=true')).json();
		expect(body.text).toContain('Hi Jane');
	});

	test('uses the fallback without a body', async () => {
		const response = await renderTemplate('read-key');
		expect((await response.json()).text).toContain('Hello friend');
	});

	test('returns 404 for a template that was never published', async () => {
		expect((await renderTemplate('read-key', '{}', UNPUBLISHED_ID)).status).toBe(404);
	});

	test('rejects invalid values and invalid json with 400', async () => {
		expect((await renderTemplate('read-key', JSON.stringify({ values: { name: 42 } }))).status).toBe(400);
		expect((await renderTemplate('read-key', '{nope')).status).toBe(400);
	});

	test('returns 404 for a template of another workspace', async () => {
		expect((await renderTemplate('other-workspace-key', '{}')).status).toBe(404);
	});

	test('rejects a body over 1 MiB with 413 payload_too_large', async () => {
		const response = await renderTemplate('read-key', JSON.stringify({ values: { name: 'x'.repeat(1024 * 1024) } }));
		expect(response.status).toBe(413);
		expect(await response.json()).toMatchObject({ error: { code: 'payload_too_large', issues: [] } });
	});

	test('counts only successful renders against the monthly quota', async () => {
		renderQuota.counted = 0;
		renderQuota.left = null;
		await renderTemplate('read-key', '{}');
		await renderTemplate('read-key', '{}', UNPUBLISHED_ID);
		await renderTemplate('read-key', '{nope');
		expect(renderQuota.counted).toBe(1);
	});

	test('answers 402 quota_exceeded once the renders of the month are used up', async () => {
		renderQuota.left = 1;
		expect((await renderTemplate('read-key', '{}')).status).toBe(200);
		const response = await renderTemplate('read-key', '{}');
		expect(response.status).toBe(402);
		expect(await response.json()).toEqual({ error: { code: 'quota_exceeded', issues: [], message: 'The plan allows 2 renders per month.' } });
		renderQuota.left = null;
	});
});

describe('GET /api/v1/templates/:id/variables', () => {
	test('lists the variables of the latest published version by default', async () => {
		const response = await listVariables('read-key');
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ items: [{ fallback: 'friend', key: 'name' }] });
	});

	test('lists the variables of the draft with draft=true', async () => {
		expect(await (await listVariables('read-key', TEMPLATE_ID, '?draft=true')).json()).toEqual({ items: [{ fallback: 'there', key: 'name' }] });
	});

	test('returns 404 for a template that was never published, unless draft=true', async () => {
		expect((await listVariables('read-key', UNPUBLISHED_ID)).status).toBe(404);
		expect((await listVariables('read-key', UNPUBLISHED_ID, '?draft=true')).status).toBe(200);
	});

	test('returns 404 for a template of another workspace', async () => {
		const response = await listVariables('other-workspace-key');
		expect(response.status).toBe(404);
		expect((await response.json()).error.code).toBe('not_found');
		expect((await listVariables('other-workspace-key', TEMPLATE_ID, '?draft=true')).status).toBe(404);
	});

	test('rejects an invalid draft flag with 400', async () => {
		expect((await listVariables('read-key', TEMPLATE_ID, '?draft=maybe')).status).toBe(400);
	});
});

describe('PATCH /api/v1/templates/:id/variables/:key', () => {
	test('rejects requests without an api key with 401', async () => {
		expect((await updateVariable(undefined, '{"key":"first_name"}')).status).toBe(401);
	});

	test('requires template:update, so read keys get 403', async () => {
		requested.length = 0;
		const response = await updateVariable('read-key', '{"key":"first_name"}');
		expect(requested).toEqual([{ template: ['update'] }]);
		expect(response.status).toBe(403);
		expect((await response.json()).error.code).toBe('forbidden');
	});

	test('renames the variable of the draft and returns it', async () => {
		const response = await updateVariable('write-key', '{"key":"first_name"}');
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ fallback: 'there', key: 'first_name' });
	});

	test('changes the fallback, or removes it with null', async () => {
		expect(await (await updateVariable('write-key', '{"fallback":"pal"}')).json()).toEqual({ fallback: 'pal', key: 'name' });
		expect(await (await updateVariable('write-key', '{"fallback":null}')).json()).toEqual({ fallback: null, key: 'name' });
	});

	test("updates the key's workspace as the api key, for the audit log", async () => {
		updates.length = 0;
		await updateVariable('write-key', '{"key":"first_name"}');
		expect(updates).toEqual([{ actor: { id: 'write-key', type: 'api_key' }, workspaceId: WORKSPACE_ID }]);
	});

	test('returns 404 for a missing variable, a template of another workspace or a malformed id', async () => {
		for (const response of [
			await updateVariable('write-key', '{"key":"first_name"}', TEMPLATE_ID, 'missing'),
			await updateVariable('other-workspace-write-key', '{"key":"first_name"}'),
			await updateVariable('write-key', '{"key":"first_name"}', 'not-a-uuid'),
		]) {
			expect(response.status).toBe(404);
			expect((await response.json()).error.code).toBe('not_found');
		}
	});

	test('rejects a key that breaks the key rule, an empty body, unknown fields and invalid json with 400', async () => {
		for (const body of ['{"key":"1name"}', '{"key":"first name"}', '{}', '{"label":"x"}', 'not json', undefined]) {
			const response = await updateVariable('write-key', body);
			expect(response.status).toBe(400);
			expect((await response.json()).error.code).toBe('invalid_input');
		}
	});

	test('returns 409 conflict when another variable already has the new key', async () => {
		// The unpublished draft gets a second variable, `plan`, for this test only.
		const target = drafts[1];
		if (target === undefined) throw new Error('Missing draft.');
		const original = target.document;
		const withPlan = greeting('Hi', 'there');
		withPlan.content[0]?.content.push({ attrs: { fallback: 'there', key: 'plan' }, type: 'variable' });
		target.document = withPlan;
		const response = await updateVariable('write-key', '{"key":"plan"}', UNPUBLISHED_ID).finally(() => {
			target.document = original;
		});

		expect(response.status).toBe(409);
		expect((await response.json()).error.code).toBe('conflict');
	});

	test('rejects a body over 1 MiB with 413 payload_too_large', async () => {
		const response = await updateVariable('write-key', JSON.stringify({ fallback: 'x'.repeat(1024 * 1024) }));
		expect(response.status).toBe(413);
	});
});

describe('POST /api/v1/templates', () => {
	const body = JSON.stringify({ document: greeting('Hi'), name: 'Welcome' });

	test('rejects requests without an api key with 401', async () => {
		expect((await createTemplate(undefined, body)).status).toBe(401);
	});

	test('requires template:create, so read keys get 403', async () => {
		requested.length = 0;
		const response = await createTemplate('read-key', body);
		expect(requested).toEqual([{ template: ['create'] }]);
		expect(response.status).toBe(403);
		expect((await response.json()).error.code).toBe('forbidden');
	});

	test("creates the template in the key's workspace as the api key and returns it with its editor url", async () => {
		writes.length = 0;
		const response = await createTemplate('write-key', body);
		expect(response.status).toBe(201);
		expect(await response.json()).toMatchObject({ brandKitId: null, document: greeting('Hi'), editorUrl: `${APP_URL}/templates/${CREATED_ID}`, id: CREATED_ID, name: 'Welcome' });
		expect(writes).toEqual([{ actor: { id: 'write-key', type: 'api_key' }, workspaceId: WORKSPACE_ID }]);
	});

	test('rejects a document that does not match the document model with 422 and every issue', async () => {
		const response = await createTemplate('write-key', JSON.stringify({ document: invalidDocument, name: 'Welcome' }));
		expect(response.status).toBe(422);
		const { error } = await response.json();
		expect(error.code).toBe('invalid_document');
		expect(error.issues).toEqual([expect.stringContaining('content.0 (heading)')]);
	});

	test('rejects a missing name or document, unknown fields and invalid json with 400', async () => {
		for (const invalid of [
			JSON.stringify({ document: greeting('Hi') }),
			JSON.stringify({ name: 'Welcome' }),
			JSON.stringify({ document: greeting('Hi'), name: 'Welcome', published: true }),
			'not json',
		]) {
			const response = await createTemplate('write-key', invalid);
			expect(response.status).toBe(400);
			expect((await response.json()).error.code).toBe('invalid_input');
		}
	});

	test('answers 402 quota_exceeded when the plan allows no more templates', async () => {
		templatesFull = true;
		const response = await createTemplate('write-key', body).finally(() => {
			templatesFull = false;
		});
		expect(response.status).toBe(402);
		expect((await response.json()).error.code).toBe('quota_exceeded');
	});
});

describe('PATCH /api/v1/templates/:id', () => {
	test('requires template:update, so read keys get 403', async () => {
		requested.length = 0;
		const response = await updateTemplate('read-key', '{"name":"Renamed"}');
		expect(requested).toEqual([{ template: ['update'] }]);
		expect(response.status).toBe(403);
	});

	test('updates the draft as the api key and returns it with its editor url', async () => {
		writes.length = 0;
		const response = await updateTemplate('write-key', JSON.stringify({ document: greeting('Hey'), name: 'Renamed' }));
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({ document: greeting('Hey'), editorUrl: `${APP_URL}/templates/${TEMPLATE_ID}`, id: TEMPLATE_ID, name: 'Renamed' });
		expect(writes).toEqual([{ actor: { id: 'write-key', type: 'api_key' }, workspaceId: WORKSPACE_ID }]);
	});

	test('returns 404 for a template of another workspace or a malformed id', async () => {
		for (const response of [await updateTemplate('other-workspace-write-key', '{"name":"Renamed"}'), await updateTemplate('write-key', '{"name":"Renamed"}', 'not-a-uuid')]) {
			expect(response.status).toBe(404);
			expect((await response.json()).error.code).toBe('not_found');
		}
	});

	test('rejects a document that does not match the document model with 422', async () => {
		const response = await updateTemplate('write-key', JSON.stringify({ document: invalidDocument }));
		expect(response.status).toBe(422);
		expect((await response.json()).error.code).toBe('invalid_document');
	});

	test('rejects an empty body, an empty name and unknown fields with 400', async () => {
		for (const invalid of ['{}', '{"name":" "}', '{"publish":true}']) {
			const response = await updateTemplate('write-key', invalid);
			expect(response.status).toBe(400);
			expect((await response.json()).error.code).toBe('invalid_input');
		}
	});
});
