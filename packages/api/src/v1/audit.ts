/**
 * The audit log route of the REST API v1.
 *
 * @module
 */

import { readAuditEvents } from '@templr/audit';
import { requireApiKey } from '@templr/auth';
import { configuredQuotas } from '@templr/billing';
import { searchParamsOf } from '../http/draft';
import { errorResponse, invalidInputResponse } from '../http/responses';
import { apiRoute } from '../http/route';
import type { StaticRouteContext } from './context';
import { auditEventListQuery } from './schemas';

/**
 * `GET /api/v1/audit-events?cursor&limit`: lists the audit events of the API
 * key's workspace, newest first. Requires a key with the `audit` grant. In
 * the cloud only the events within the audit history of the workspace
 * owner's plan are listed, as in the app.
 */
export const listAuditEvents = apiRoute('/api/v1/audit-events', async (request: Request, _context: StaticRouteContext, log) => {
	const access = await requireApiKey(request.headers, { auditLog: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	const { workspaceId } = access.data;
	log.workspaceId = workspaceId;

	const query = auditEventListQuery.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	// Failures are thrown: `apiRoute` logs them and answers `500 internal_error`.
	const retention = configuredQuotas ? await configuredQuotas.auditRetention(workspaceId, {}) : null;
	if (retention && !retention.ok) throw retention.error;
	const since = retention?.data?.since;

	const page = await readAuditEvents(workspaceId, query.data, since ? { since } : {});
	if (!page.ok) throw page.error;
	return Response.json(page.data);
});
