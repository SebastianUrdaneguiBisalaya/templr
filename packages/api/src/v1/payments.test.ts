import { describe, expect, mock, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import type { WorkspacePermission } from '@templr/auth/permissions';
import type { BillingPayment } from '@templr/billing';
import type { PageQuery } from '@templr/database/pagination';
import { paymentPage } from './schemas';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
// The app URL of the local environment, if set; receipt links are built from it.
process.env.BETTER_AUTH_URL ??= 'https://app.example.com';
const APP_URL = new URL(process.env.BETTER_AUTH_URL).origin;

const approved: BillingPayment = {
	amount: 19,
	amountRefunded: 0,
	cardLastFourDigits: '4242',
	createdAt: new Date('2026-12-01T10:00:00.000Z'),
	currency: 'USD',
	hasReceipt: true,
	id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
	paidAt: new Date('2026-12-01T10:00:05.000Z'),
	paymentMethodId: 'visa',
	status: 'approved',
	statusDetail: 'accredited',
};
const rejected: BillingPayment = { ...approved, hasReceipt: false, id: '1f2e3d4c-5b6a-4978-8a6b-5c4d3e2f1a0b', paidAt: null, status: 'rejected', statusDetail: 'cc_rejected_insufficient_amount' };

/** The keys the fake `requireApiKey` knows: whether they have the `billing` grant. */
const KEYS: Readonly<Record<string, { readonly billing: boolean }>> = { 'audit-key': { billing: false }, 'billing-key': { billing: true } };

// The real `requireApiKey` verifies keys through Better Auth and its database; tests replace it.
function verifyKey(headers: Headers, permission: WorkspacePermission) {
	const key = headers.get('x-api-key');
	const known = key === null ? undefined : KEYS[key];
	if (known === undefined) return { error: new AuthError('unauthorized', 'Invalid or expired API key.'), ok: false };
	if (permission.billing !== undefined && !known.billing) return { error: new AuthError('forbidden', 'This API key does not allow this action.'), ok: false };
	return { data: { grants: known.billing ? ['billing'] : ['audit'], keyId: key, scope: 'read', workspaceId: WORKSPACE_ID }, ok: true };
}
const actualAuth = await import('@templr/auth');
mock.module('@templr/auth', () => ({
	...actualAuth,
	requireApiKey: (headers: Headers, permission: WorkspacePermission) => Promise.resolve(verifyKey(headers, permission)),
	requireWorkspaceAccess: () => Promise.resolve({ error: new AuthError('not_found', 'Workspace not found.'), ok: false }),
}));
mock.module('@templr/database', () => ({ db: {} }));

/** The reads of the payments: the workspace and the page query. */
const reads: { readonly query: PageQuery; readonly workspaceId: string }[] = [];
let readFails = false;
const actualBilling = await import('@templr/billing');
mock.module('@templr/billing', () => ({
	...actualBilling,
	readWorkspacePayments: (workspaceId: string, query: PageQuery) => {
		reads.push({ query, workspaceId });
		return Promise.resolve(readFails ? { error: new Error('connection refused'), ok: false } : { data: { items: [approved, rejected], nextCursor: 'next', total: 3 }, ok: true });
	},
}));

const { V1_ROUTES } = await import('./routes');
const route = V1_ROUTES['/api/v1/payments'];
const listPayments = (key?: string, search = '') =>
	route.GET(new Request(`http://localhost/api/v1/payments${search}`, { headers: key === undefined ? {} : { 'x-api-key': key } }), { params: Promise.resolve({}) });

describe('GET /api/v1/payments', () => {
	test('lists the payments of the key workspace owner with their receipt links', async () => {
		reads.length = 0;
		const response = await listPayments('billing-key', '?limit=2');

		expect(response.status).toBe(200);
		const body = await response.json();
		expect(paymentPage.safeParse(body).error).toBeUndefined();
		expect(body).toMatchObject({ nextCursor: 'next', total: 3 });
		expect(body.items[0]).toEqual({
			amount: 19,
			amountRefunded: 0,
			cardLastFourDigits: '4242',
			createdAt: '2026-12-01T10:00:00.000Z',
			currency: 'USD',
			id: approved.id,
			paidAt: '2026-12-01T10:00:05.000Z',
			paymentMethodId: 'visa',
			receiptUrl: `${APP_URL}/subscription?receipt=${approved.id}`,
			status: 'approved',
		});
		expect(body.items[1]).toMatchObject({ paidAt: null, receiptUrl: null, status: 'rejected' });
		expect(reads).toEqual([{ query: { limit: 2 }, workspaceId: WORKSPACE_ID }]);
	});

	test('requires a key with the billing grant', async () => {
		reads.length = 0;
		expect((await listPayments()).status).toBe(401);
		expect((await listPayments('audit-key')).status).toBe(403);
		expect(reads).toEqual([]);
	});

	test('rejects an invalid page query', async () => {
		expect((await listPayments('billing-key', '?cursor=nope')).status).toBe(400);
	});

	test('answers 500 without details when the payments cannot be read', async () => {
		readFails = true;
		const response = await listPayments('billing-key');
		readFails = false;

		expect(response.status).toBe(500);
		expect((await response.json()).error.code).toBe('internal_error');
	});
});
