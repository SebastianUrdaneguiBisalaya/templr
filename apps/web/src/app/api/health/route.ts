import { healthResponse } from '@templr/api';
import { checkDatabase } from '@templr/database';
import { connection } from 'next/server';

/**
 * `GET /api/health`: 200 when the app and PostgreSQL respond, 503 otherwise.
 * Public and without internal details; used by the Docker healthcheck.
 * Waits for a request first, so it is checked on every request, never
 * prerendered or cached.
 */
export async function GET(): Promise<Response> {
	await connection();
	return healthResponse(checkDatabase);
}
