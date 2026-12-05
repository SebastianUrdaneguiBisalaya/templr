/**
 * Billing operations of the web app: read the billing overview, the plan usage
 * and the receipt of a payment, subscribe with a card token and cancel. The user always comes from the session;
 * `@templr/billing` checks that they own a workspace and filters every query
 * by their id.
 *
 * Billing is optional: without Mercado Pago (`billing` is `null`) every
 * operation answers `not_found`, like a page that does not exist.
 *
 * Dependencies are injected so tests run without Next.js, a database or Mercado Pago.
 *
 * @module
 */

import type { BillingService, QuotaService, ReceiptDocuments, SubscribeInput } from '@templr/billing';
import { BillingError } from '@templr/billing/errors';
import { z } from 'zod';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The billing functions the operations use. */
export type BillingApi = Pick<BillingService, 'cancel' | 'overview' | 'subscribe'>;

/** What the operations depend on. */
export interface BillingOperationsDeps extends SessionDeps {
	/** The billing of the instance, or `null` when Mercado Pago is not configured. */
	readonly billing: BillingApi | null;
	/** The quotas of the instance; `null` without billing. */
	readonly quotas: Pick<QuotaService, 'usage'> | null;
	/** The receipts of the payments; `null` without billing. */
	readonly receipts: Pick<ReceiptDocuments, 'forPayment'> | null;
}

/** Shapes only; `@templr/billing` validates the subscription. */
const noArgs = z.object({});
const paymentArgs = z.object({ paymentId: z.uuid() });

const notConfigured = () => Promise.resolve({ error: new BillingError('not_found', 'Billing is not available.'), ok: false as const });

/**
 * Creates the billing operations.
 *
 * @param deps - The session reader, the page refresh and the billing of the instance.
 */
export function billingOperations(deps: BillingOperationsDeps) {
	const { billing, quotas, receipts } = deps;
	const { read, write } = sessionRunners(deps);

	return {
		/** Cancels the signed-in user's subscription; it is never charged again. */
		cancel: () => write(noArgs, {}, userId => (billing ? billing.cancel(userId) : notConfigured())),

		/** The plans, the current subscription and the latest payments of the signed-in user. */
		overview: () => read(noArgs, {}, userId => (billing ? billing.overview(userId) : notConfigured())),

		/** The receipt of one of the signed-in user's payments, as an HTML document; `not_found` when it has none or is not theirs. */
		receipt: (paymentId: string) => read(paymentArgs, { paymentId }, (userId, args) => (billing && receipts ? receipts.forPayment(userId, args.paymentId) : notConfigured())),

		/** Subscribes the signed-in user to a plan with a card token created in the browser. */
		subscribe: (input: SubscribeInput) => write(noArgs, {}, userId => (billing ? billing.subscribe(userId, input) : notConfigured())),

		/** How much of each quota of their plan the signed-in user has used, with each workspace they own. */
		usage: () => read(noArgs, {}, userId => (billing && quotas ? quotas.usage(userId) : notConfigured())),
	};
}

/** The billing operations. */
export type BillingOperations = ReturnType<typeof billingOperations>;
