/**
 * The stored receipts, in PostgreSQL.
 *
 * @module
 */

import { db } from '@templr/database';
import { billingReceipts } from '@templr/database/schema';
import { and, asc, eq, inArray, lte, sql } from 'drizzle-orm';
import type { ReceiptRepository } from './outbox';

/** The {@link ReceiptRepository} of the app's database. */
export const databaseReceiptRepository: ReceiptRepository = {
	async claimDue(now, leaseUntil, limit) {
		// One statement: the rows another run locked are skipped, so each receipt is claimed once.
		const due = db
			.select({ id: billingReceipts.id })
			.from(billingReceipts)
			.where(and(eq(billingReceipts.status, 'pending'), lte(billingReceipts.nextAttemptAt, now)))
			.orderBy(asc(billingReceipts.nextAttemptAt))
			.limit(limit)
			.for('update', { skipLocked: true });
		return await db
			.update(billingReceipts)
			.set({ attempts: sql`${billingReceipts.attempts} + 1`, nextAttemptAt: leaseUntil })
			.where(inArray(billingReceipts.id, due))
			.returning();
	},

	async markFailed(id, changes) {
		await db.update(billingReceipts).set(changes).where(eq(billingReceipts.id, id));
	},

	async markSent(id, sentAt) {
		await db.update(billingReceipts).set({ lastError: null, sentAt, status: 'sent' }).where(eq(billingReceipts.id, id));
	},
};
