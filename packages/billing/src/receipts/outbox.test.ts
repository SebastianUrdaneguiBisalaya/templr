import { describe, expect, test } from 'bun:test';
import { BillingError, failure, success } from '../errors';
import { type BillingReceiptRow, MAX_RECEIPT_ATTEMPTS, nextAttemptAfter, RECEIPT_LEASE_MS, type ReceiptRepository, receiptOutbox, type SendReceipt } from './outbox';
import type { ReceiptVariables } from './variables';

const NOW = new Date('2026-12-03T12:00:00.000Z');
const MINUTE = 60_000;

const variables: ReceiptVariables = {
	amount: '10.00',
	billing_period: 'Monthly',
	card_brand: 'visa',
	card_last_four: '4242',
	currency: 'USD',
	date: NOW.toUTCString(),
	payer_email: 'owner@example.com',
	payment_id: 'mp-pay-1',
	plan: 'Pro',
};

function receipt(overrides: Partial<BillingReceiptRow> = {}): BillingReceiptRow {
	return {
		attempts: 0,
		createdAt: NOW,
		id: crypto.randomUUID(),
		lastError: null,
		mercadopagoPaymentId: 'mp-pay-1',
		nextAttemptAt: NOW,
		paymentId: null,
		recipient: 'owner@example.com',
		sentAt: null,
		status: 'pending',
		updatedAt: NOW,
		variables,
		...overrides,
	};
}

/** An in-memory outbox with the same claim rule as the PostgreSQL one. */
function memoryRepository(rows: readonly BillingReceiptRow[]) {
	const receipts = new Map(rows.map(row => [row.id, row]));
	const update = (id: string, changes: Partial<BillingReceiptRow>) => {
		const row = receipts.get(id);
		if (row) receipts.set(id, { ...row, ...changes });
		return Promise.resolve();
	};
	const repository: ReceiptRepository = {
		claimDue: (now, leaseUntil, limit) => {
			const due = [...receipts.values()]
				.filter(row => row.status === 'pending' && row.nextAttemptAt <= now)
				.sort((a, b) => a.nextAttemptAt.getTime() - b.nextAttemptAt.getTime())
				.slice(0, limit)
				.map(row => ({ ...row, attempts: row.attempts + 1, nextAttemptAt: leaseUntil }));
			for (const row of due) receipts.set(row.id, row);
			return Promise.resolve(due);
		},
		markFailed: (id, changes) => update(id, changes),
		markSent: (id, sentAt) => update(id, { lastError: null, sentAt, status: 'sent' }),
	};
	return { receipts, repository };
}

/** A sender that records what it sends and answers with `reply`. */
function recordingSender(reply: () => ReturnType<SendReceipt> = () => Promise.resolve(success(null))) {
	const sent: { recipient: string; variables: ReceiptVariables }[] = [];
	const send: SendReceipt = message => {
		sent.push({ ...message });
		return reply();
	};
	return { send, sent };
}

const mailingFailure = (): ReturnType<SendReceipt> => Promise.resolve(failure(new BillingError('mailing_error', 'The provider is down.')));

describe('nextAttemptAfter', () => {
	test('waits longer after every failed attempt', () => {
		expect(nextAttemptAfter(1, NOW)).toEqual(new Date(NOW.getTime() + 5 * MINUTE));
		expect(nextAttemptAfter(2, NOW)).toEqual(new Date(NOW.getTime() + 30 * MINUTE));
		expect(nextAttemptAfter(3, NOW)).toEqual(new Date(NOW.getTime() + 120 * MINUTE));
		expect(nextAttemptAfter(4, NOW)).toEqual(new Date(NOW.getTime() + 720 * MINUTE));
	});

	test('stops after the last attempt', () => {
		expect(nextAttemptAfter(MAX_RECEIPT_ATTEMPTS, NOW)).toBeNull();
	});
});

describe('receiptOutbox', () => {
	test('sends a due receipt with its variables and marks it sent', async () => {
		const row = receipt();
		const store = memoryRepository([row]);
		const sender = recordingSender();

		const result = await receiptOutbox({ now: () => NOW, repository: store.repository, send: sender.send }).sendDue();

		expect(result.data).toEqual({ failed: 0, retrying: 0, sent: 1 });
		expect(sender.sent).toEqual([{ recipient: 'owner@example.com', variables }]);
		expect(store.receipts.get(row.id)).toMatchObject({ attempts: 1, sentAt: NOW, status: 'sent' });
	});

	test('skips receipts that are not due, already sent or failed', async () => {
		const store = memoryRepository([
			receipt({ nextAttemptAt: new Date(NOW.getTime() + MINUTE) }),
			receipt({ mercadopagoPaymentId: 'mp-pay-2', sentAt: NOW, status: 'sent' }),
			receipt({ mercadopagoPaymentId: 'mp-pay-3', status: 'failed' }),
		]);
		const sender = recordingSender();

		const result = await receiptOutbox({ now: () => NOW, repository: store.repository, send: sender.send }).sendDue();

		expect(result.data).toEqual({ failed: 0, retrying: 0, sent: 0 });
		expect(sender.sent).toEqual([]);
	});

	test('a failed send is retried later with its error recorded', async () => {
		const row = receipt();
		const store = memoryRepository([row]);

		const result = await receiptOutbox({ now: () => NOW, repository: store.repository, send: recordingSender(mailingFailure).send }).sendDue();

		expect(result.data).toEqual({ failed: 0, retrying: 1, sent: 0 });
		expect(store.receipts.get(row.id)).toMatchObject({
			attempts: 1,
			lastError: 'mailing_error: The provider is down.',
			nextAttemptAt: new Date(NOW.getTime() + 5 * MINUTE),
			status: 'pending',
		});
	});

	test('a receipt is sent once even when retried until it works', async () => {
		const row = receipt();
		const store = memoryRepository([row]);
		let now = NOW;
		let reply: () => ReturnType<SendReceipt> = mailingFailure;
		const sender = recordingSender(() => reply());
		const outbox = receiptOutbox({ now: () => now, repository: store.repository, send: sender.send });

		await outbox.sendDue();
		now = new Date(NOW.getTime() + MINUTE);
		await outbox.sendDue(); // Not due yet.
		now = new Date(NOW.getTime() + 6 * MINUTE);
		reply = () => Promise.resolve(success(null));
		await outbox.sendDue();
		now = new Date(NOW.getTime() + 60 * MINUTE);
		await outbox.sendDue(); // Already sent.

		expect(sender.sent).toHaveLength(2);
		expect(store.receipts.get(row.id)).toMatchObject({ attempts: 2, lastError: null, status: 'sent' });
	});

	test('the last failed attempt marks the receipt failed', async () => {
		const row = receipt({ attempts: MAX_RECEIPT_ATTEMPTS - 1 });
		const store = memoryRepository([row]);

		const result = await receiptOutbox({ now: () => NOW, repository: store.repository, send: recordingSender(mailingFailure).send }).sendDue();

		expect(result.data).toEqual({ failed: 1, retrying: 0, sent: 0 });
		expect(store.receipts.get(row.id)).toMatchObject({ attempts: MAX_RECEIPT_ATTEMPTS, status: 'failed' });
	});

	test('stored variables that are invalid fail the receipt without sending it', async () => {
		const row = receipt({ variables: { amount: 10 } });
		const store = memoryRepository([row]);
		const sender = recordingSender();

		const result = await receiptOutbox({ now: () => NOW, repository: store.repository, send: sender.send }).sendDue();

		expect(result.data).toEqual({ failed: 1, retrying: 0, sent: 0 });
		expect(sender.sent).toEqual([]);
		expect(store.receipts.get(row.id)?.status).toBe('failed');
	});

	test('a claimed receipt is leased, so another run does not send it', async () => {
		const row = receipt();
		const store = memoryRepository([row]);
		const sender = recordingSender();
		const claimed = await store.repository.claimDue(NOW, new Date(NOW.getTime() + RECEIPT_LEASE_MS), 10);

		await receiptOutbox({ now: () => NOW, repository: store.repository, send: sender.send }).sendDue();

		expect(claimed).toHaveLength(1);
		expect(sender.sent).toEqual([]);
	});

	test('returns database_error when the receipts cannot be claimed', async () => {
		const repository: ReceiptRepository = { claimDue: () => Promise.reject(new Error('Connection lost.')), markFailed: () => Promise.resolve(), markSent: () => Promise.resolve() };

		const result = await receiptOutbox({ now: () => NOW, repository, send: recordingSender().send }).sendDue();

		expect(result.error?.code).toBe('database_error');
	});
});
