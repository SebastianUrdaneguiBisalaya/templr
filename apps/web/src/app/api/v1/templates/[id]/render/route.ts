import { requireApiKey } from '@templr/auth';
import { renderDraftTemplate, renderPublishedTemplate, templateValuesSchema } from '@templr/templates';
import { z } from 'zod';
import { draftQuerySchema, searchParamsOf } from '@/lib/api/draft';
import { withRequestLog } from '@/lib/api/request-log';
import { errorResponse, invalidInputResponse } from '@/lib/api/responses';

/** The request body: values for the template placeholders, by key. Missing keys use the placeholder's fallback. */
const renderBodySchema = z.object({ values: templateValuesSchema.optional() });

/**
 * `POST /api/v1/templates/:id/render?draft`: renders a template of the API
 * key's workspace with `{ values }` and returns `{ html, text }`. By default
 * the latest published version (404 when never published); with
 * `draft=true`, the draft. Rendering only reads, so a `read` key is enough.
 */
export const POST = withRequestLog('/api/v1/templates/[id]/render', async (request: Request, context: RouteContext<'/api/v1/templates/[id]/render'>, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = draftQuerySchema.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const body = renderBodySchema.safeParse(await readJson(request));
	if (!body.success) return invalidInputResponse(body.error);

	const { id } = await context.params;
	const render = query.data.draft ? renderDraftTemplate : renderPublishedTemplate;
	const rendered = await render(access.data.workspaceId, id, body.data.values);
	return rendered.ok ? Response.json(rendered.data) : errorResponse(rendered.error);
});

/** The JSON body, `{}` when it is empty, or `null` when it is not valid JSON (rejected by the schema). */
async function readJson(request: Request): Promise<z.core.util.JSONType> {
	const text = await request.text();
	if (text.trim() === '') return {};
	try {
		return z.json().parse(JSON.parse(text));
	} catch {
		return null;
	}
}
