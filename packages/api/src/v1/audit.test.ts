import { describe, expect, mock, test } from 'bun:test';
import type { ReadAuditEventsOptions } from '@templr/audit';
import { AuthError } from '@templr/auth/errors';
import type { WorkspacePermission } from '@templr/auth/permissions';
import type { PageQuery } from '@templr/database/pagination';
import { auditEventPage } from './schemas';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const RETENTION_SINCE = new Date('2026-09-04T12:00:00.000Z');

const event = {
	action: 'template.updated',
	actor: { id: 'u1', type: 'user' as const },
	createdAt: new Date('2026-12-01T10:00:00.000Z'),
	id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
	metadata: { documentChanged: true, name: 'Welcome' },
	resourceExists: true,
	resourceId: '1f2e3d4c-5b6a-4978-8a6b-5c4d3e2f1a0b',
	resourceType: 'template',
};

/** The keys the fake `requireApiKey` knows: whether they have the `audit` grant. */
const KEYS: Readonly<Record<string, { readonly audit: boolean }>> = { 'audit-key': { audit: true }, 'write-key': { audit: false } };

// The real `requireApiKey` verifies keys through Better Auth and its database; tests replace it.
function verifyKey(headers: Headers, permission: WorkspacePermission) {
	const key = headers.get('x-api-key');
	const known = key === null ? undefined : KEYS[key];
	if (known === undefined) return { error: new AuthError('unauthorized', 'Invalid or expired API key.'), ok: false };
	if (permission.auditLog !== undefined && !known.audit) return { error: new AuthError('forbidden', 'This API key does not allow this action.'), ok: false };
	return { data: { grants: known.audit ? ['audit'] : [], keyId: key, scope: 'write', workspaceId: WORKSPACE_ID }, ok: true };
}
const actualAuth = await import('@templr/auth');
mock.module('@templr/auth', () => ({
	...actualAuth,
	requireApiKey: (headers: Headers, permission: WorkspacePermission) => Promise.resolve(verifyKey(headers, permission)),
	requireWorkspaceAccess: () => Promise.resolve({ error: new AuthError('not_found', 'Workspace not found.'), ok: false }),
}));
mock.module('@templr/database', () => ({ db: {} }));

/** The reads of the audit log: the workspace, the page query and the retention. */
const reads: { readonly options: ReadAuditEventsOptions; readonly query: PageQuery; readonly workspaceId: string }[] = [];
let readFails = false;
const actualAudit = await import('@templr/audit');
mock.module('@templr/audit', () => ({
	...actualAudit,
	readAuditEvents: (workspaceId: string, query: PageQuery, options: ReadAuditEventsOptions = {}) => {
		reads.push({ options, query, workspaceId });
		return Promise.resolve(readFails ? { error: new Error('connection refused'), ok: false } : { data: { items: [event], nextCursor: null, total: 1 }, ok: true });
	},
}));

const actualBilling = await import('@templr/billing');
mock.module('@templr/billing', () => ({
	...actualBilling,
	configuredQuotas: { auditRetention: () => Promise.resolve({ data: { days: 90, since: RETENTION_SINCE }, ok: true }) },
}));

const { V1_ROUTES } = await import('./routes');
const route = V1_ROUTES['/api/v1/audit-events'];
const listAuditEvents = (key?: string, search = '') =>
	route.GET(new Request(`http://localhost/api/v1/audit-events${search}`, { headers: key === undefined ? {} : { 'x-api-key': key } }), { params: Promise.resolve({}) });

describe('GET /api/v1/audit-events', () => {
	test('lists the events of the key workspace within the plan retention', async () => {
		reads.length = 0;
		const response = await listAuditEvents('audit-key', '?limit=5');

		expect(response.status).toBe(200);
		const body = await response.json();
		expect(auditEventPage.safeParse(body).success).toBe(true);
		expect(body.items[0]).toMatchObject({ action: 'template.updated', createdAt: '2026-12-01T10:00:00.000Z', metadata: { name: 'Welcome' } });
		expect(reads).toEqual([{ options: { since: RETENTION_SINCE }, query: { limit: 5 }, workspaceId: WORKSPACE_ID }]);
	});

	test('requires a key with the audit grant', async () => {
		reads.length = 0;
		expect((await listAuditEvents()).status).toBe(401);
		expect((await listAuditEvents('write-key')).status).toBe(403);
		expect(reads).toEqual([]);
	});

	test('rejects an invalid page query', async () => {
		expect((await listAuditEvents('audit-key', '?limit=0')).status).toBe(400);
	});

	test('answers 500 without details when the log cannot be read', async () => {
		readFails = true;
		const response = await listAuditEvents('audit-key');
		readFails = false;

		expect(response.status).toBe(500);
		expect((await response.json()).error.code).toBe('internal_error');
	});
});
