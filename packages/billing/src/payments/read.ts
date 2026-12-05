/**
 * Reads the payments of a workspace's owner, newest first, a page at a
 * time. Payments belong to the user who owns the subscription, so a workspace
 * shows those of its owner. Access is checked by the caller (an API key with
 * the `billing` grant, which only owners can give). Without billing nothing is
 * ever stored, so the list is empty.
 *
 * @module
 */

import { db } from '@templr/database';
import { afterCursor, countOf, cursorTimestamp, type Page, type PageQuery, toPage } from '@templr/database/pagination';
import { billingPayments, billingReceipts } from '@templr/database/schema';
import { and, count, desc, eq } from 'drizzle-orm';
import { attempt, type BillingResult, success } from '../errors';
import type { BillingPayment } from '../manage/schemas';
import { databaseQuotaRepository } from '../quotas/repository';

/** An empty page, for a workspace without an owner. */
const EMPTY_PAGE: Page<BillingPayment> = { items: [], nextCursor: null, total: 0 };

/**
 * Lists the payments of the workspace owner, newest first, with whether each
 * has a receipt. Never holds card numbers or tokens.
 *
 * @param workspaceId - An authorized workspace id.
 * @param query - The parsed `cursor` and `limit`.
 * @returns A page of payments, or a `database_error`.
 */
export async function readWorkspacePayments(workspaceId: string, query: PageQuery): Promise<BillingResult<Page<BillingPayment>>> {
	const owner = await attempt('Could not read the workspace owner.', () => databaseQuotaRepository.findWorkspaceOwner(workspaceId));
	if (!owner.ok) return owner;
	if (!owner.data) return success(EMPTY_PAGE);

	const filters = eq(billingPayments.userId, owner.data);
	const read = await attempt('Could not read the payments.', () =>
		Promise.all([
			db
				.select({
					amount: billingPayments.amount,
					amountRefunded: billingPayments.amountRefunded,
					cardLastFourDigits: billingPayments.cardLastFourDigits,
					createdAt: billingPayments.createdAt,
					currency: billingPayments.currency,
					cursorAt: cursorTimestamp(billingPayments.createdAt),
					id: billingPayments.id,
					paidAt: billingPayments.paidAt,
					paymentMethodId: billingPayments.paymentMethodId,
					receiptId: billingReceipts.id,
					status: billingPayments.status,
					statusDetail: billingPayments.statusDetail,
				})
				.from(billingPayments)
				.leftJoin(billingReceipts, eq(billingReceipts.mercadopagoPaymentId, billingPayments.mercadopagoPaymentId))
				.where(and(filters, query.cursor ? afterCursor(billingPayments.createdAt, billingPayments.id, query.cursor) : undefined))
				.orderBy(desc(billingPayments.createdAt), desc(billingPayments.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(billingPayments).where(filters),
		])
	);
	if (!read.ok) return read;

	const [rows, counted] = read.data;
	const page = toPage(rows, query.limit, countOf(counted));
	return success({ ...page, items: page.items.map(({ receiptId, ...payment }) => ({ ...payment, hasReceipt: receiptId !== null })) });
}
