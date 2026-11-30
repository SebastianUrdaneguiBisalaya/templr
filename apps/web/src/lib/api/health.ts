/**
 * Response of the public health endpoint (`/api/health`).
 *
 * @module
 */

import type { DatabaseHealthResult } from '@templr/database/health';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Runs `checkDatabase` and answers 200 `{ status: 'ok' }` when it succeeds, or
 * 503 `{ status: 'unavailable' }` otherwise. Never exposes internal details
 * and is never cached.
 *
 * @param checkDatabase - The database health check.
 */
export async function healthResponse(checkDatabase: () => Promise<DatabaseHealthResult>): Promise<Response> {
	const database = await checkDatabase();
	return database.ok ? Response.json({ status: 'ok' }, { headers: NO_STORE }) : Response.json({ status: 'unavailable' }, { headers: NO_STORE, status: 503 });
}
