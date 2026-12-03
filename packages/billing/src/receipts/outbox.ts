/**
 * The outbox of receipt emails. The webhook only queues a receipt (one per
 * payment); this sends the due ones, retrying failed sends later with a
 * growing delay, up to {@link MAX_RECEIPT_ATTEMPTS}. Sending never touches the
 * payment: a failed receipt only waits for its next attempt.
 *
 * Several runs never send the same receipt: claiming a receipt counts the
 * attempt and leases it until {@link RECEIPT_LEASE_MS} later, in one atomic
 * update that skips the rows another run holds.
 *
 * @module
 */

import type { billingReceipts } from '@templr/database/schema';
import { attempt, type BillingError, type BillingResult, success } from '../errors';
import { type ReceiptVariables, receiptVariablesSchema } from './variables';

/** A stored receipt. */
export type BillingReceiptRow = typeof billingReceipts.$inferSelect;

/** How many sends a receipt gets before it is marked `failed`. */
export const MAX_RECEIPT_ATTEMPTS = 5;

/** The delays before the second, third, fourth and fifth send. */
export const RECEIPT_RETRY_DELAYS_MS: readonly number[] = [5 * 60_000, 30 * 60_000, 2 * 60 * 60_000, 12 * 60 * 60_000];

/** How long a claimed receipt is held by the run sending it: 10 minutes. */
export const RECEIPT_LEASE_MS = 10 * 60_000;

/** How many receipts one run sends at most. */
export const RECEIPT_BATCH_SIZE = 50;

/** Where receipts are stored. */
export interface ReceiptRepository {
	/**
	 * Claims up to `limit` pending receipts due at `now`, oldest first: adds one
	 * to their attempts and moves their next attempt to `leaseUntil`, skipping
	 * the receipts another run holds.
	 */
	readonly claimDue: (now: Date, leaseUntil: Date, limit: number) => Promise<readonly BillingReceiptRow[]>;
	/** Records a failed send: `pending` with its next attempt, or `failed` for good. */
	readonly markFailed: (id: string, changes: { readonly lastError: string; readonly nextAttemptAt: Date; readonly status: 'failed' | 'pending' }) => Promise<void>;
	/** Marks the receipt sent. */
	readonly markSent: (id: string, sentAt: Date) => Promise<void>;
}

/** Sends one receipt email. */
export type SendReceipt = (receipt: { readonly recipient: string; readonly variables: ReceiptVariables }) => Promise<BillingResult<null>>;

/** What the outbox depends on. */
export interface ReceiptOutboxDeps {
	/** Returns the current time. */
	readonly now: () => Date;
	readonly repository: ReceiptRepository;
	readonly send: SendReceipt;
}

/** What one run did. */
export interface SentReceipts {
	/** Failed sends that reached the last attempt. */
	readonly failed: number;
	/** Failed sends that will be retried. */
	readonly retrying: number;
	readonly sent: number;
}

/** The receipt outbox. */
export interface ReceiptOutbox {
	/** Sends the pending receipts that are due. */
	readonly sendDue: () => Promise<BillingResult<SentReceipts>>;
}

/**
 * When a receipt that failed its send is tried again, or `null` when that was
 * its last attempt.
 *
 * @param attempts - How many sends were tried, the failed one included.
 * @param now - When the send failed.
 */
export function nextAttemptAfter(attempts: number, now: Date): Date | null {
	if (attempts >= MAX_RECEIPT_ATTEMPTS) return null;
	const delay = RECEIPT_RETRY_DELAYS_MS[Math.max(attempts - 1, 0)] ?? RECEIPT_RETRY_DELAYS_MS.at(-1) ?? 0;
	return new Date(now.getTime() + delay);
}

/**
 * Creates the receipt outbox.
 *
 * @param deps - The stored receipts, the sender and the clock.
 */
export function receiptOutbox(deps: ReceiptOutboxDeps): ReceiptOutbox {
	const { now, repository, send } = deps;

	/** Sends one claimed receipt and records the outcome. */
	async function deliver(receipt: BillingReceiptRow): Promise<BillingResult<'failed' | 'retrying' | 'sent'>> {
		const variables = receiptVariablesSchema.safeParse(receipt.variables);
		const sent = variables.success ? await send({ recipient: receipt.recipient, variables: variables.data }) : null;
		if (sent?.ok) {
			const marked = await attempt('Could not record the sent receipt.', () => repository.markSent(receipt.id, now()));
			return marked.ok ? success('sent') : marked;
		}

		// Stored variables that do not parse never will: no retry.
		const next = variables.success ? nextAttemptAfter(receipt.attempts, now()) : null;
		const lastError = sent ? describe(sent.error) : 'The stored receipt variables are invalid.';
		const marked = await attempt('Could not record the failed receipt.', () => repository.markFailed(receipt.id, { lastError, nextAttemptAt: next ?? now(), status: next ? 'pending' : 'failed' }));
		return marked.ok ? success(next ? 'retrying' : 'failed') : marked;
	}

	return {
		async sendDue() {
			const startedAt = now();
			const claimed = await attempt('Could not claim the due receipts.', () => repository.claimDue(startedAt, new Date(startedAt.getTime() + RECEIPT_LEASE_MS), RECEIPT_BATCH_SIZE));
			if (!claimed.ok) return claimed;

			const counts = { failed: 0, retrying: 0, sent: 0 };
			for (const receipt of claimed.data) {
				const outcome = await deliver(receipt);
				// A receipt whose outcome could not be recorded keeps its lease and is retried when it ends.
				if (outcome.ok) counts[outcome.data] += 1;
			}
			return success(counts);
		},
	};
}

function describe(error: BillingError): string {
	return [`${error.code}: ${error.message}`, ...error.issues].join('\n');
}
