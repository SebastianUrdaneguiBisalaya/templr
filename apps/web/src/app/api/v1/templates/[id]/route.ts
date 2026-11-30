import { requireApiKey } from '@templr/auth';
import { readPublishedVersion, readTemplate } from '@templr/templates';
import { draftQuerySchema, searchParamsOf } from '@/lib/api/draft';
import { errorResponse, invalidInputResponse } from '@/lib/api/responses';

/**
 * `GET /api/v1/templates/:id?draft`: returns a template of the API key's
 * workspace with its document. By default the latest published version
 * (404 when never published); with `draft=true`, the draft. Templates of
 * other workspaces and malformed ids return 404. Requires a `read` or
 * `write` key.
 */
export async function GET(request: Request, context: RouteContext<'/api/v1/templates/[id]'>): Promise<Response> {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);

	const query = draftQuerySchema.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const { id } = await context.params;
	const template = query.data.draft ? await readTemplate(access.data.workspaceId, id) : await readPublishedVersion(access.data.workspaceId, id);
	return template.ok ? Response.json(template.data) : errorResponse(template.error);
}
