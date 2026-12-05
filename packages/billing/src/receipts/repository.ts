/**
 * The stored receipts, in PostgreSQL.
 *
 * @module
 */

import { db } from '@templr/database';
import { billingPayments, billingReceipts } from '@templr/database/schema';
import { and, asc, eq, getTableColumns, inArray, lte, sql } from 'drizzle-orm';
import type { ReceiptDocumentRepository } from './document';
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

/** The {@link ReceiptDocumentRepository} of the app's database: a receipt is found through its payment, filtered by the user. */
export const databaseReceiptDocumentRepository: ReceiptDocumentRepository = {
	async findForPayment(userId, paymentId) {
		const [row] = await db
			.select(getTableColumns(billingReceipts))
			.from(billingReceipts)
			.innerJoin(billingPayments, eq(billingPayments.mercadopagoPaymentId, billingReceipts.mercadopagoPaymentId))
			.where(and(eq(billingPayments.id, paymentId), eq(billingPayments.userId, userId)))
			.limit(1);
		return row;
	},
};
