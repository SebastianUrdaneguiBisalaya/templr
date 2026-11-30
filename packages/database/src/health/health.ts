/**
 * Database health check: a cheap `SELECT 1` bounded by a timeout, so a hung
 * connection reports as unavailable instead of blocking the caller.
 *
 * @module
 */

/** Default time to wait for the database before reporting it unavailable. */
export const DEFAULT_HEALTH_TIMEOUT_MS = 2000;

/** The part of a PostgreSQL client the health check needs. */
export interface Pingable {
	query(text: string): Promise<object>;
}

/**
 * Machine-readable health error categories:
 *
 * - `unavailable`: the query failed (connection refused, authentication, etc.).
 * - `timeout`: the database did not answer within the timeout.
 */
export type DatabaseHealthErrorCode = 'unavailable' | 'timeout';

/** The error returned when the database is not healthy. */
export class DatabaseHealthError extends Error {
	override readonly name = 'DatabaseHealthError';
	/** The error category. */
	readonly code: DatabaseHealthErrorCode;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param cause - The underlying error, if any.
	 */
	constructor(code: DatabaseHealthErrorCode, message: string, cause?: Error) {
		super(message, { cause });
		this.code = code;
	}
}

/** A healthy database and how long it took to answer. */
export interface DatabaseHealth {
	readonly latencyMs: number;
}

/** The outcome of a health check. Errors are returned, never thrown. */
export type DatabaseHealthResult = { readonly data: DatabaseHealth; readonly ok: true } | { readonly error: DatabaseHealthError; readonly ok: false };

/**
 * Runs `SELECT 1` against `client`, failing with `timeout` if it takes longer
 * than `timeoutMs`.
 *
 * @param client - The PostgreSQL client or pool.
 * @param timeoutMs - Maximum time to wait, in milliseconds.
 */
export async function pingDatabase(client: Pingable, timeoutMs: number = DEFAULT_HEALTH_TIMEOUT_MS): Promise<DatabaseHealthResult> {
	const startedAt = performance.now();
	let timer: ReturnType<typeof setTimeout> | undefined;
	const timedOut = new Promise<'timeout'>(resolve => {
		timer = setTimeout(() => resolve('timeout'), timeoutMs);
	});

	try {
		const outcome = await Promise.race([client.query('SELECT 1').then(() => 'answered' as const), timedOut]);
		if (outcome === 'timeout') return { error: new DatabaseHealthError('timeout', `The database did not answer within ${timeoutMs} ms.`), ok: false };
		return { data: { latencyMs: Math.round(performance.now() - startedAt) }, ok: true };
	} catch (thrown) {
		const cause = thrown instanceof Error ? thrown : new Error('Database query failed.', { cause: thrown });
		return { error: new DatabaseHealthError('unavailable', 'The database is unavailable.', cause), ok: false };
	} finally {
		clearTimeout(timer);
	}
}
