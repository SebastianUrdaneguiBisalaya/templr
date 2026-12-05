/**
 * The `payments` resource: read the payments of the subscription of the
 * workspace owner.
 *
 * @module
 */

import { type Page, type Payment, pageSchema, paymentSchema } from '../schemas.js';
import type { Transport } from '../transport.js';
import type { ListOptions } from './templates.js';

const paymentPage = pageSchema(paymentSchema);

/**
 * The payments of the workspace owner's subscription, newest first, each
 * with the link to its receipt in the app. Requires an API key with the
 * `billing` grant, which only the workspace owner can give.
 */
export class Payments {
	readonly #transport: Transport;

	/** @internal */
	constructor(transport: Transport) {
		this.#transport = transport;
	}

	/** Lists one page of payments, newest first. */
	list(options: ListOptions = {}): Promise<Page<Payment>> {
		return this.#transport.send({ method: 'GET', path: '/api/v1/payments', query: { cursor: options.cursor, limit: options.limit } }, paymentPage);
	}

	/**
	 * Iterates over every payment, newest first, requesting the next page when
	 * the previous one is used up.
	 *
	 * @example
	 * ```ts
	 * for await (const payment of templr.payments.listAll({ limit: 100 })) console.log(payment.status, payment.receiptUrl);
	 * ```
	 */
	async *listAll(options: Omit<ListOptions, 'cursor'> = {}): AsyncGenerator<Payment, void, undefined> {
		let cursor: string | undefined;
		do {
			const page = await this.list(cursor === undefined ? options : { ...options, cursor });
			yield* page.items;
			cursor = page.nextCursor ?? undefined;
		} while (cursor !== undefined);
	}
}
