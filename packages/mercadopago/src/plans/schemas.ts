/**
 * Schemas of the subscription plans (`/preapproval_plan`).
 *
 * @module
 */

import { z } from 'zod';
import { amountSchema, compact, currencySchema, frequencyTypeSchema, idSchema, paginationSchema } from '../shared/schemas';

/** A free trial before the first charge. */
const freeTrialSchema = z.object({
	/** How many `frequencyType` units the trial lasts. */
	frequency: z.int().positive(),
	/** The unit of the trial length. */
	frequencyType: frequencyTypeSchema,
});

/** Schema of {@link CreatePlanInput}. */
export const createPlanInputSchema = z.object({
	/** The charged amount per period. Changing it later also changes the subscriptions of the plan. */
	amount: amountSchema,
	/** Where Mercado Pago sends the payer back after subscribing. Required by Mercado Pago. */
	backUrl: z.url(),
	/** Charges on this day of the month (1 to 28). Only for monthly plans. */
	billingDay: z.int().min(1).max(28).optional(),
	/** Charges a proportional amount for the days until the first `billingDay`. */
	billingDayProportional: z.boolean().optional(),
	/** The currency, e.g. `USD` or `PEN`. It must be accepted in the seller's country. */
	currency: currencySchema,
	/** A free trial before the first charge. */
	freeTrial: freeTrialSchema.optional(),
	/** Charges every `frequency` `frequencyType` units, e.g. 1 month or 15 days. */
	frequency: z.int().positive(),
	/** The unit of the billing frequency. */
	frequencyType: frequencyTypeSchema,
	/** How many charges the subscription makes before ending. Omit to charge until cancelled. */
	repetitions: z.int().positive().optional(),
	/** The name the payer sees at checkout and in Mercado Pago notifications (sent as `reason`). */
	title: z.string().trim().min(1),
});

/** Schema of {@link UpdatePlanInput}. */
export const updatePlanInputSchema = createPlanInputSchema.partial().refine(input => Object.values(input).some(value => value !== undefined), 'Give at least one field to update.');

/** Schema of {@link ListPlansInput}. */
export const listPlansInputSchema = paginationSchema;

/** A plan to create. */
export type CreatePlanInput = z.input<typeof createPlanInputSchema>;

/** The fields of a plan to change. At least one is required. */
export type UpdatePlanInput = z.input<typeof updatePlanInputSchema>;

/** The filters and pagination of `plans.list`. */
export type ListPlansInput = z.input<typeof listPlansInputSchema>;

/** Maps a plan input to the body of the Mercado Pago API. */
export function toPlanBody(input: z.output<typeof updatePlanInputSchema>): object {
	const autoRecurring = {
		billing_day: input.billingDay,
		billing_day_proportional: input.billingDayProportional,
		currency_id: input.currency,
		free_trial: input.freeTrial ? { frequency: input.freeTrial.frequency, frequency_type: input.freeTrial.frequencyType } : undefined,
		frequency: input.frequency,
		frequency_type: input.frequencyType,
		repetitions: input.repetitions,
		transaction_amount: input.amount,
	};
	const hasRecurrence = Object.values(autoRecurring).some(value => value !== undefined);
	return compact({ auto_recurring: hasRecurrence ? compact(autoRecurring) : undefined, back_url: input.backUrl, reason: input.title });
}

/** A plan as returned by Mercado Pago, normalized. */
export const planSchema = z
	.object({
		auto_recurring: z.object({
			billing_day: z.number().nullish(),
			billing_day_proportional: z.boolean().nullish(),
			currency_id: z.string(),
			free_trial: z.object({ frequency: z.number(), frequency_type: frequencyTypeSchema }).nullish(),
			frequency: z.number(),
			frequency_type: frequencyTypeSchema,
			repetitions: z.number().nullish(),
			transaction_amount: z.number(),
		}),
		back_url: z.string().nullish(),
		date_created: z.string().nullish(),
		id: idSchema,
		init_point: z.string().nullish(),
		last_modified: z.string().nullish(),
		reason: z.string(),
		status: z.enum(['active', 'cancelled', 'canceled']).transform(status => (status === 'active' ? 'active' : 'cancelled')),
		subscribed: z.number().nullish(),
	})
	.transform(plan => ({
		amount: plan.auto_recurring.transaction_amount,
		backUrl: plan.back_url ?? null,
		billingDay: plan.auto_recurring.billing_day ?? null,
		billingDayProportional: plan.auto_recurring.billing_day_proportional ?? false,
		createdAt: plan.date_created ?? null,
		currency: plan.auto_recurring.currency_id,
		freeTrial: plan.auto_recurring.free_trial ? { frequency: plan.auto_recurring.free_trial.frequency, frequencyType: plan.auto_recurring.free_trial.frequency_type } : null,
		frequency: plan.auto_recurring.frequency,
		frequencyType: plan.auto_recurring.frequency_type,
		id: plan.id,
		repetitions: plan.auto_recurring.repetitions ?? null,
		status: plan.status,
		subscriberCount: plan.subscribed ?? null,
		title: plan.reason,
		updatedAt: plan.last_modified ?? null,
	}));

/** A subscription plan. */
export type Plan = z.output<typeof planSchema>;
