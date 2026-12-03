import { describe, expect, test } from 'bun:test';
import { BillingError, type BillingResult } from '@templr/billing/errors';
import { type BillingReceiptsDeps, billingReceiptsResponse } from './receipts';

const SECRET = 'a-cron-secret-of-32-characters!!';

const request = (authorization?: string) => new Request('https://app.example.com/api/billing/receipts', { headers: authorization ? { authorization } : {} });

type Sent = BillingResult<{ readonly failed: number; readonly retrying: number; readonly sent: number }>;

function billing(cronSecret: string | null, sent: Sent = { data: { failed: 0, retrying: 1, sent: 2 }, ok: true }) {
	let calls = 0;
	const deps: BillingReceiptsDeps = {
		config: { cronSecret },
		receipts: {
			sendDue: () => {
				calls += 1;
				return Promise.resolve(sent);
			},
		},
	};
	return { calls: () => calls, deps };
}

describe('billingReceiptsResponse', () => {
	test('answers 404 when billing is not configured', async () => {
		expect((await billingReceiptsResponse(request(`Bearer ${SECRET}`), null)).status).toBe(404);
	});

	test('sends the due receipts and answers with the counts', async () => {
		const { calls, deps } = billing(SECRET);

		const response = await billingReceiptsResponse(request(`Bearer ${SECRET}`), deps);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ failed: 0, retrying: 1, sent: 2 });
		expect(calls()).toBe(1);
	});

	test('rejects a missing or wrong token with 401 without sending', async () => {
		const { calls, deps } = billing(SECRET);

		expect((await billingReceiptsResponse(request(), deps)).status).toBe(401);
		expect((await billingReceiptsResponse(request('Bearer wrong'), deps)).status).toBe(401);
		expect((await billingReceiptsResponse(request(SECRET), deps)).status).toBe(401);
		expect(calls()).toBe(0);
	});

	test('rejects every request when CRON_SECRET is not set', async () => {
		const { calls, deps } = billing(null);

		expect((await billingReceiptsResponse(request('Bearer null'), deps)).status).toBe(401);
		expect((await billingReceiptsResponse(request('Bearer '), deps)).status).toBe(401);
		expect(calls()).toBe(0);
	});

	test('answers 500 when the receipts cannot be read', async () => {
		const { deps } = billing(SECRET, { error: new BillingError('database_error', 'Down.'), ok: false });

		expect((await billingReceiptsResponse(request(`Bearer ${SECRET}`), deps)).status).toBe(500);
	});
});
