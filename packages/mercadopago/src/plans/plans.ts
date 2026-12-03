/**
 * Subscription plans: templates that define how much and how often subscribers are charged.
 *
 * @module
 */

import type { HttpClient } from '../client/http';
import { segment } from '../client/http';
import { pageSchema, parseInput } from '../shared/schemas';
import type { MercadoPagoResult, Page, WriteOptions } from '../types';
import { type CreatePlanInput, createPlanInputSchema, type ListPlansInput, listPlansInputSchema, type Plan, planSchema, toPlanBody, type UpdatePlanInput, updatePlanInputSchema } from './schemas';

/** Operations on subscription plans. */
export interface Plans {
	/**
	 * Creates a plan.
	 *
	 * @example
	 * ```ts
	 * const plan = await mercadoPago.plans.create({
	 * 	amount: 9.99, backUrl: 'https://example.com/billing', currency: 'USD',
	 * 	frequency: 1, frequencyType: 'months', title: 'Pro',
	 * });
	 * ```
	 */
	create(input: CreatePlanInput, options?: WriteOptions): Promise<MercadoPagoResult<Plan>>;
	/** Gets a plan by id. */
	get(id: string): Promise<MercadoPagoResult<Plan>>;
	/** Lists the plans of the account, newest first. */
	list(input?: ListPlansInput): Promise<MercadoPagoResult<Page<Plan>>>;
	/**
	 * Changes a plan. Mercado Pago also applies a new title or amount to the
	 * existing subscriptions of the plan, without proration.
	 */
	update(id: string, input: UpdatePlanInput, options?: WriteOptions): Promise<MercadoPagoResult<Plan>>;
}

/**
 * Creates the plan operations.
 *
 * @param http - The HTTP client.
 */
export function createPlans(http: HttpClient): Plans {
	return {
		async create(input, options = {}) {
			const parsed = parseInput(createPlanInputSchema, input, 'Invalid plan.');
			if (!parsed.ok) return parsed;
			return await http.request({ body: toPlanBody(parsed.data), idempotencyKey: options.idempotencyKey, method: 'POST', path: '/preapproval_plan', schema: planSchema });
		},
		async get(id) {
			return await http.request({ method: 'GET', path: `/preapproval_plan/${segment(id)}`, schema: planSchema });
		},
		async list(input = {}) {
			const parsed = parseInput(listPlansInputSchema, input, 'Invalid plan search.');
			if (!parsed.ok) return parsed;
			const query = { limit: parsed.data.limit, offset: parsed.data.offset, sort: 'date_created', criteria: 'desc' };
			return await http.request({ method: 'GET', path: '/preapproval_plan/search', query, schema: pageSchema(planSchema) });
		},
		async update(id, input, options = {}) {
			const parsed = parseInput(updatePlanInputSchema, input, 'Invalid plan update.');
			if (!parsed.ok) return parsed;
			return await http.request({ body: toPlanBody(parsed.data), idempotencyKey: options.idempotencyKey, method: 'PUT', path: `/preapproval_plan/${segment(id)}`, schema: planSchema });
		},
	};
}
