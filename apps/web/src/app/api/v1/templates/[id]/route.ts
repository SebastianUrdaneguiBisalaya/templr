import { requireApiKey } from '@templr/auth';
import { readTemplate } from '@templr/templates';
import { errorResponse } from '@/lib/api/responses';

/**
 * `GET /api/v1/templates/:id`: returns a template of the API key's workspace
 * with its document. Templates of other workspaces and malformed ids return
 * 404. Requires a `read` or `write` key.
 */
export async function GET(request: Request, context: RouteContext<'/api/v1/templates/[id]'>): Promise<Response> {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);

	const { id } = await context.params;
	const template = await readTemplate(access.data.workspaceId, id);
	return template.ok ? Response.json(template.data) : errorResponse(template.error);
}
