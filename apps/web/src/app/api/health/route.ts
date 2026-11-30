import { checkDatabase } from '@templr/database';
import { healthResponse } from '@/lib/api/health';

/** Checked on every request, never cached. */
export const dynamic = 'force-dynamic';

/**
 * `GET /api/health`: 200 when the app and PostgreSQL respond, 503 otherwise.
 * Public and without internal details; used by the Docker healthcheck.
 */
export function GET(): Promise<Response> {
	return healthResponse(checkDatabase);
}
