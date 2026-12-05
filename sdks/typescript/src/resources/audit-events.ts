/**
 * The `auditEvents` resource: read the workspace audit log.
 *
 * @module
 */

import { type AuditEvent, auditEventSchema, type Page, pageSchema } from '../schemas.js';
import type { Transport } from '../transport.js';
import type { ListOptions } from './templates.js';

const auditEventPage = pageSchema(auditEventSchema);

/**
 * The audit log of the workspace: who did what, newest first. Requires an
 * API key with the `audit` grant. In the cloud only the events within the
 * audit history of the workspace owner's plan are listed.
 */
export class AuditEvents {
	readonly #transport: Transport;

	/** @internal */
	constructor(transport: Transport) {
		this.#transport = transport;
	}

	/** Lists one page of events, newest first. */
	list(options: ListOptions = {}): Promise<Page<AuditEvent>> {
		return this.#transport.send({ method: 'GET', path: '/api/v1/audit-events', query: { cursor: options.cursor, limit: options.limit } }, auditEventPage);
	}

	/**
	 * Iterates over every event, newest first, requesting the next page when
	 * the previous one is used up.
	 *
	 * @example
	 * ```ts
	 * for await (const event of templr.auditEvents.listAll({ limit: 100 })) console.log(event.action);
	 * ```
	 */
	async *listAll(options: Omit<ListOptions, 'cursor'> = {}): AsyncGenerator<AuditEvent, void, undefined> {
		let cursor: string | undefined;
		do {
			const page = await this.list(cursor === undefined ? options : { ...options, cursor });
			yield* page.items;
			cursor = page.nextCursor ?? undefined;
		} while (cursor !== undefined);
	}
}
