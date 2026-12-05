import { describe, expect, test } from 'bun:test';
import type { AuditEvent } from '@templr/audit';
import { AuthError } from '@templr/auth/errors';
import { BillingError } from '@templr/billing/errors';
import { fakeQuotas } from '../actions/fake-quotas';
import type { SessionDeps } from '../actions/run';
import { type AuditApi, auditOperations } from './operations';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const EDITOR_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';

const event: AuditEvent = {
	action: 'template.published',
	actor: { id: 'user-1', type: 'user' },
	createdAt: new Date('2026-11-30T00:00:00Z'),
	id: 'e1',
	metadata: { version: 2 },
	resourceId: 't1',
	resourceExists: true,
	resourceType: 'template',
};

/** The `since` of the last read. */
let readSince: Date | undefined;

/** A fake `@templr/auth`: only owners and admins hold `auditLog:read`. */
const audit: AuditApi = {
	listWorkspaceAuditEvents: (_userId, workspaceId, query, options) => {
		readSince = options?.since;
		if (workspaceId === EDITOR_WORKSPACE_ID) return Promise.resolve({ error: new AuthError('forbidden', 'You do not have permission to do this.'), ok: false });
		if (workspaceId !== WORKSPACE_ID) return Promise.resolve({ error: new AuthError('not_found', 'Workspace not found.'), ok: false });
		return Promise.resolve({ data: { items: [event], nextCursor: null, total: query.limit }, ok: true });
	},
};

const session: SessionDeps = { currentUser: () => Promise.resolve({ data: 'user-1', ok: true }), refresh: () => undefined };
const operations = auditOperations({ ...session, audit, quotas: null });

describe('audit operations', () => {
	test('list the events with the default page size', async () => {
		expect(await operations.list(WORKSPACE_ID)).toEqual({ data: { items: [event], nextCursor: null, retentionDays: null, total: 20 }, ok: true });
	});

	test('do not let editors read the log and hide other workspaces', async () => {
		expect(await operations.list(EDITOR_WORKSPACE_ID)).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		expect(await operations.list('11111111-2222-4333-8444-555555555555')).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('show every event without billing', async () => {
		await operations.list(WORKSPACE_ID);
		expect(readSince).toBeUndefined();
	});

	test('hide the events older than the retention of the owner plan', async () => {
		const since = new Date('2026-09-04T00:00:00Z');
		const { calls, quotas } = fakeQuotas({ retention: { days: 90, since } });
		expect(await auditOperations({ ...session, audit, quotas }).list(WORKSPACE_ID)).toMatchObject({ data: { retentionDays: 90 }, ok: true });
		expect(readSince).toEqual(since);
		expect(calls).toEqual([{ caller: { userId: 'user-1' }, check: 'auditRetention', subject: WORKSPACE_ID }]);
		await auditOperations({ ...session, audit, quotas: fakeQuotas().quotas }).list(WORKSPACE_ID);
		expect(readSince).toBeUndefined();
	});

	test('fail when the retention cannot be read', async () => {
		const quotas = { auditRetention: () => Promise.resolve({ error: new BillingError('database_error', 'down'), ok: false as const }) };
		expect(await auditOperations({ ...session, audit, quotas }).list(WORKSPACE_ID)).toMatchObject({ error: { code: 'database_error' }, ok: false });
	});

	test('expose no way to change or delete events', () => {
		expect(Object.keys(operations)).toEqual(['list']);
	});
});
