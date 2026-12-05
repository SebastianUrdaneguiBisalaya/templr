/**
 * The stored billing rows, in PostgreSQL. Subscriptions and payments are
 * filtered by the user they are given.
 *
 * @module
 */

import { db } from '@templr/database';
import { billingPayments, billingPlans, billingReceipts, billingSubscriptions, billingTiers, billingWebhookEvents } from '@templr/database/schema';
import { and, asc, desc, eq, getTableColumns, gt, ne } from 'drizzle-orm';
import type { BillingRepository } from './service';

/** The {@link BillingRepository} of the app's database. */
export const databaseBillingRepository: BillingRepository = {
	async findActivePlan(id) {
		const [row] = await db
			.select()
			.from(billingPlans)
			.where(and(eq(billingPlans.id, id), eq(billingPlans.active, true)))
			.limit(1);
		return row;
	},

	async findCurrentSubscription(userId) {
		const [row] = await db
			.select()
			.from(billingSubscriptions)
			.where(and(eq(billingSubscriptions.userId, userId), ne(billingSubscriptions.status, 'cancelled')))
			.limit(1);
		return row;
	},

	async findPaidCancelledSubscription(userId, now) {
		const [row] = await db
			.select()
			.from(billingSubscriptions)
			.where(and(eq(billingSubscriptions.userId, userId), eq(billingSubscriptions.status, 'cancelled'), gt(billingSubscriptions.paidUntil, now)))
			.orderBy(desc(billingSubscriptions.paidUntil))
			.limit(1);
		return row;
	},

	async findPlan(id) {
		const [row] = await db.select().from(billingPlans).where(eq(billingPlans.id, id)).limit(1);
		return row;
	},

	async findPlanByMercadoPagoId(mercadopagoPlanId) {
		const [row] = await db.select().from(billingPlans).where(eq(billingPlans.mercadopagoPlanId, mercadopagoPlanId)).limit(1);
		return row;
	},

	async findTierByKey(key) {
		const [row] = await db.select().from(billingTiers).where(eq(billingTiers.key, key)).limit(1);
		return row;
	},

	async findSubscription(id) {
		const [row] = await db.select().from(billingSubscriptions).where(eq(billingSubscriptions.id, id)).limit(1);
		return row;
	},

	async findSubscriptionByMercadoPagoId(mercadopagoSubscriptionId) {
		const [row] = await db.select().from(billingSubscriptions).where(eq(billingSubscriptions.mercadopagoSubscriptionId, mercadopagoSubscriptionId)).limit(1);
		return row;
	},

	async insertReceipt(receipt) {
		const rows = await db.insert(billingReceipts).values(receipt).onConflictDoNothing({ target: billingReceipts.mercadopagoPaymentId }).returning({ id: billingReceipts.id });
		return rows.length > 0;
	},

	async insertPlan(values) {
		const [row] = await db.insert(billingPlans).values(values).returning();
		if (row === undefined) throw new Error('The insert returned no row.');
		return row;
	},

	async isEventProcessed(eventId) {
		const [row] = await db.select({ id: billingWebhookEvents.id }).from(billingWebhookEvents).where(eq(billingWebhookEvents.id, eventId)).limit(1);
		return row !== undefined;
	},

	async listActivePlans() {
		return await db.select().from(billingPlans).where(eq(billingPlans.active, true)).orderBy(asc(billingPlans.position), asc(billingPlans.createdAt));
	},

	async listPayments(userId, limit) {
		const rows = await db
			.select({ payment: getTableColumns(billingPayments), receiptId: billingReceipts.id })
			.from(billingPayments)
			.leftJoin(billingReceipts, eq(billingReceipts.mercadopagoPaymentId, billingPayments.mercadopagoPaymentId))
			.where(eq(billingPayments.userId, userId))
			.orderBy(desc(billingPayments.createdAt))
			.limit(limit);
		return rows.map(({ payment, receiptId }) => ({ ...payment, hasReceipt: receiptId !== null }));
	},

	async markEventProcessed(eventId, type) {
		await db.insert(billingWebhookEvents).values({ id: eventId, type }).onConflictDoNothing();
	},

	async updatePaymentByMercadoPagoId(mercadopagoPaymentId, changes) {
		const [row] = await db.update(billingPayments).set(changes).where(eq(billingPayments.mercadopagoPaymentId, mercadopagoPaymentId)).returning();
		return row;
	},

	async updatePlanByMercadoPagoId(mercadopagoPlanId, changes) {
		await db.update(billingPlans).set(changes).where(eq(billingPlans.mercadopagoPlanId, mercadopagoPlanId));
	},

	async upsertPayment(values) {
		const [row] = await db
			.insert(billingPayments)
			.values(values)
			.onConflictDoUpdate({
				set: {
					amount: values.amount,
					amountRefunded: values.amountRefunded,
					cardLastFourDigits: values.cardLastFourDigits,
					paidAt: values.paidAt,
					paymentMethodId: values.paymentMethodId,
					status: values.status,
					statusDetail: values.statusDetail,
					updatedAt: new Date(),
				},
				target: billingPayments.mercadopagoPaymentId,
			})
			.returning();
		if (row === undefined) throw new Error('The upsert returned no row.');
		return row;
	},

	async upsertSubscription(values) {
		const [row] = await db
			.insert(billingSubscriptions)
			.values(values)
			.onConflictDoUpdate({
				set: {
					amount: values.amount,
					cancelledAt: values.cancelledAt,
					currency: values.currency,
					frequency: values.frequency,
					frequencyType: values.frequencyType,
					mercadopagoPlanId: values.mercadopagoPlanId,
					nextPaymentAt: values.nextPaymentAt,
					paidUntil: values.paidUntil,
					status: values.status,
					updatedAt: new Date(),
				},
				target: billingSubscriptions.mercadopagoSubscriptionId,
			})
			.returning();
		if (row === undefined) throw new Error('The upsert returned no row.');
		return row;
	},
};
