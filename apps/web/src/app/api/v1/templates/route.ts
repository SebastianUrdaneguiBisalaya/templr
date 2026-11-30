import { requireApiKey } from '@templr/auth';
import { readTemplates, templateListQuerySchema } from '@templr/templates';
import { errorResponse, invalidInputResponse } from '@/lib/api/responses';

/**
 * `GET /api/v1/templates?cursor&limit`: lists the templates of the API key's
 * workspace, most recently updated first, without their documents. Requires
 * a `read` or `write` key.
 */
export async function GET(request: Request): Promise<Response> {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);

	const query = templateListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
	if (!query.success) return invalidInputResponse(query.error);

	const page = await readTemplates(access.data.workspaceId, query.data);
	return page.ok ? Response.json(page.data) : errorResponse(page.error);
}
