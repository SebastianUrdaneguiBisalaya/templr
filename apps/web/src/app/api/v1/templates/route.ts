import { requireApiKey } from '@templr/auth';
import { readPublishedTemplates, readTemplates, templateListQuerySchema } from '@templr/templates';
import { draftQuerySchema, searchParamsOf } from '@/lib/api/draft';
import { errorResponse, invalidInputResponse } from '@/lib/api/responses';
import { apiRoute, preflightRoute } from '@/lib/api/route';

const listQuerySchema = templateListQuerySchema.extend(draftQuerySchema.shape);

/**
 * `GET /api/v1/templates?cursor&limit&draft`: lists the templates of the API
 * key's workspace without their documents. By default only published
 * templates, each with its latest version, most recently published first;
 * with `draft=true`, every template with its draft, most recently updated
 * first. Requires a `read` or `write` key.
 */
export const GET = apiRoute('/api/v1/templates', async (request: Request, _context: RouteContext<'/api/v1/templates'>, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = listQuerySchema.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const page = query.data.draft ? await readTemplates(access.data.workspaceId, query.data) : await readPublishedTemplates(access.data.workspaceId, query.data);
	return page.ok ? Response.json(page.data) : errorResponse(page.error);
});

/** Browser preflight; see `lib/api/cors.ts`. */
export const OPTIONS = preflightRoute('/api/v1/templates', ['GET']);
