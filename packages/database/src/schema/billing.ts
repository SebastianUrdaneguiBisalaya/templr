/**
 * Billing: the plans offered, the subscriptions of each user, their payments,
 * charged through Mercado Pago, the receipts emailed for them and the REST API
 * renders counted against the plans' quotas. The tables exist on every
 * instance; without Mercado Pago configured (self-hosted) they stay empty.
 *
 * A subscription belongs to a user, not to a workspace. Subscriptions and
 * payments are an accounting record: users are soft-deleted, so their rows
 * are kept and still point to them. No card number or card token is stored.
 *
 * @module
 */

import { sql } from 'drizzle-orm';
import { bigint, boolean, date, index, integer, jsonb, numeric, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { userRecords } from './auth';

/** The unit of a billing frequency. */
export const BILLING_FREQUENCY_TYPES = ['days', 'months'] as const;

/**
 * The status of a subscription, as Mercado Pago reports it:
 *
 * - `pending`: created but not yet authorized.
 * - `authorized`: active; charged on every period.
 * - `paused`: no charges until it is resumed.
 * - `cancelled`: final; never charged again.
 */
export const BILLING_SUBSCRIPTION_STATUSES = ['pending', 'authorized', 'paused', 'cancelled'] as const;

/** The status of a payment, as Mercado Pago reports it. */
export const BILLING_PAYMENT_STATUSES = ['pending', 'approved', 'authorized', 'in_process', 'in_mediation', 'rejected', 'cancelled', 'refunded', 'charged_back'] as const;

const money = (name: string) => numeric(name, { mode: 'number', precision: 12, scale: 2 });

/**
 * The tiers sold in the cloud (e.g. `pro`, `agency`) with their quotas. Each
 * tier is sold through one or more plans (monthly, annual), so the quotas live
 * here once. A null quota is unlimited. Editable without a deploy
 * (`billing:upsert-tier`); quotas are only enforced when billing is enabled.
 */
export const billingTiers = pgTable('billing_tiers', {
	id: uuid('id').defaultRandom().primaryKey(),
	/** Stable identifier, e.g. `pro`. */
	key: text('key').notNull().unique(),
	name: text('name').notNull(),
	/** Inactive tiers are no longer listed; existing subscriptions keep them. */
	active: boolean('active').notNull().default(true),
	/** The order on the plans page, lowest first. */
	position: integer('position').notNull().default(0),
	/** Workspaces the subscribed user may own. */
	maxWorkspaces: integer('max_workspaces'),
	/** Members with an editing role (owner, admin, editor) per workspace; viewers are never counted. */
	maxEditorsPerWorkspace: integer('max_editors_per_workspace'),
	maxTemplatesPerWorkspace: integer('max_templates_per_workspace'),
	maxApiKeysPerWorkspace: integer('max_api_keys_per_workspace'),
	/** REST API renders per calendar month, across every workspace the user owns. */
	maxRendersPerMonth: integer('max_renders_per_month'),
	/** The highest rate limit, in requests per minute, an API key may be configured with. */
	maxRateLimitPerMinute: integer('max_rate_limit_per_minute'),
	/** Image storage, in bytes, across every workspace the user owns. */
	maxStorageBytes: bigint('max_storage_bytes', { mode: 'number' }),
	/** Days of audit log shown. */
	auditRetentionDays: integer('audit_retention_days'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true })
		.defaultNow()
		.notNull()
		.$onUpdate(() => new Date()),
});

/** The plans offered on the billing page. Each one mirrors a Mercado Pago plan. */
export const billingPlans = pgTable(
	'billing_plans',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		name: text('name').notNull(),
		description: text('description').notNull().default(''),
		amount: money('amount').notNull(),
		/** ISO 4217 code, e.g. `USD` or `PEN`. */
		currency: text('currency').notNull(),
		frequency: integer('frequency').notNull(),
		frequencyType: text('frequency_type', { enum: BILLING_FREQUENCY_TYPES }).notNull(),
		/** The id of the plan in Mercado Pago (`preapproval_plan_id`). */
		mercadopagoPlanId: text('mercadopago_plan_id').notNull().unique(),
		/** The tier this plan sells; its quotas apply to the subscribers. */
		tierId: uuid('tier_id').references(() => billingTiers.id, { onDelete: 'set null' }),
		/** Inactive plans are no longer offered; existing subscriptions keep them. */
		active: boolean('active').notNull().default(true),
		/** The order on the billing page, lowest first. */
		position: integer('position').notNull().default(0),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	table => [index('billing_plans_active_position_idx').on(table.active, table.position)]
);

/** The subscriptions of the users, one row per Mercado Pago subscription. */
export const billingSubscriptions = pgTable(
	'billing_subscriptions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		/** Null only for rows whose user was removed from the database by hand. */
		userId: uuid('user_id').references(() => userRecords.id, { onDelete: 'set null' }),
		planId: uuid('plan_id').references(() => billingPlans.id, { onDelete: 'set null' }),
		/** The id of the subscription in Mercado Pago (`preapproval` id). */
		mercadopagoSubscriptionId: text('mercadopago_subscription_id').notNull().unique(),
		mercadopagoPlanId: text('mercadopago_plan_id'),
		status: text('status', { enum: BILLING_SUBSCRIPTION_STATUSES }).notNull(),
		amount: money('amount'),
		currency: text('currency'),
		frequency: integer('frequency'),
		frequencyType: text('frequency_type', { enum: BILLING_FREQUENCY_TYPES }),
		payerEmail: text('payer_email'),
		nextPaymentAt: timestamp('next_payment_at', { withTimezone: true }),
		/** The end of the period already paid: the next charge while active, kept after cancelling so the plan lasts until then. */
		paidUntil: timestamp('paid_until', { withTimezone: true }),
		cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	table => [
		index('billing_subscriptions_user_id_created_at_idx').on(table.userId, table.createdAt.desc()),
		/** A user has at most one subscription that is not cancelled. */
		uniqueIndex('billing_subscriptions_one_active_per_user_idx').on(table.userId).where(sql`${table.status} <> 'cancelled'`),
	]
);

/** The payments (transactions) of the subscriptions, one row per Mercado Pago payment. */
export const billingPayments = pgTable(
	'billing_payments',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		/** Null only for rows whose user was removed from the database by hand. */
		userId: uuid('user_id').references(() => userRecords.id, { onDelete: 'set null' }),
		subscriptionId: uuid('subscription_id').references(() => billingSubscriptions.id, { onDelete: 'set null' }),
		/** The id of the payment in Mercado Pago. Unique, so webhook updates are upserts. */
		mercadopagoPaymentId: text('mercadopago_payment_id').notNull().unique(),
		/** The id of the invoice (scheduled charge) that produced the payment. */
		mercadopagoInvoiceId: text('mercadopago_invoice_id'),
		status: text('status', { enum: BILLING_PAYMENT_STATUSES }).notNull(),
		/** Why the payment has its status, e.g. `cc_rejected_insufficient_amount`. */
		statusDetail: text('status_detail'),
		amount: money('amount').notNull(),
		amountRefunded: money('amount_refunded').notNull().default(0),
		currency: text('currency').notNull(),
		/** The card brand, e.g. `visa`. */
		paymentMethodId: text('payment_method_id'),
		cardLastFourDigits: text('card_last_four_digits'),
		paidAt: timestamp('paid_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	table => [index('billing_payments_user_id_created_at_idx').on(table.userId, table.createdAt.desc())]
);

/** The Mercado Pago webhook events already processed, so a duplicated notification is skipped. */
export const billingWebhookEvents = pgTable('billing_webhook_events', {
	/** The stable event id given by `@templr/mercadopago`. */
	id: text('id').primaryKey(),
	type: text('type').notNull(),
	processedAt: timestamp('processed_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * The status of a payment receipt email:
 *
 * - `pending`: waiting for its first send or for a retry.
 * - `sent`: delivered to the mailing provider.
 * - `failed`: every attempt failed; it is not retried again.
 */
export const BILLING_RECEIPT_STATUSES = ['pending', 'sent', 'failed'] as const;

/**
 * The receipt emails of the approved payments: an outbox that is also the
 * record of what was sent. One row per Mercado Pago payment, so a payment gets
 * at most one receipt even when Mercado Pago notifies it more than once.
 */
export const billingReceipts = pgTable(
	'billing_receipts',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		paymentId: uuid('payment_id').references(() => billingPayments.id, { onDelete: 'set null' }),
		/** The id of the payment in Mercado Pago. Unique: one receipt per payment. */
		mercadopagoPaymentId: text('mercadopago_payment_id').notNull().unique(),
		/** The email address the receipt is sent to. */
		recipient: text('recipient').notNull(),
		/** The values of the receipt template, taken from the payment when it was approved. Validated by `@templr/billing` on read. */
		variables: jsonb('variables').notNull(),
		status: text('status', { enum: BILLING_RECEIPT_STATUSES }).notNull().default('pending'),
		/** How many sends were tried. */
		attempts: integer('attempts').notNull().default(0),
		/** When the next send may be tried; while a send runs, the end of its lease. */
		nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).defaultNow().notNull(),
		/** Why the last send failed. */
		lastError: text('last_error'),
		sentAt: timestamp('sent_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	table => [index('billing_receipts_status_next_attempt_at_idx').on(table.status, table.nextAttemptAt)]
);

/**
 * The REST API renders of each workspace owner per calendar month (UTC),
 * across every workspace they own, counted against their tier's
 * `max_renders_per_month`. A new month starts a new row, so the count resets.
 * Only counted when billing is enabled.
 */
export const billingRenderUsage = pgTable(
	'billing_render_usage',
	{
		userId: uuid('user_id')
			.notNull()
			.references(() => userRecords.id, { onDelete: 'cascade' }),
		/** The first day of the month (UTC), e.g. `2026-12-01`. */
		month: date('month', { mode: 'string' }).notNull(),
		renders: integer('renders').notNull().default(0),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	table => [primaryKey({ columns: [table.userId, table.month] })]
);
