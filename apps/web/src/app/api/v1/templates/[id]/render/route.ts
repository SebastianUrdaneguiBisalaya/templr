import { requireApiKey } from '@templr/auth';
import { renderDraftTemplate, renderPublishedTemplate, templateValuesSchema } from '@templr/templates';
import { z } from 'zod';
import { MAX_BODY_BYTES, readJsonBody } from '@/lib/api/body';
import { draftQuerySchema, searchParamsOf } from '@/lib/api/draft';
import { errorResponse, httpErrorResponse, invalidInputResponse } from '@/lib/api/responses';
import { apiRoute, preflightRoute } from '@/lib/api/route';

/** The request body: values for the template placeholders, by key. Missing keys use the placeholder's fallback. */
const renderBodySchema = z.object({ values: templateValuesSchema.optional() });

/**
 * `POST /api/v1/templates/:id/render?draft`: renders a template of the API
 * key's workspace with `{ values }` and returns `{ html, text }`. By default
 * the latest published version (404 when never published); with
 * `draft=true`, the draft. Rendering only reads, so a `read` key is enough.
 */
export const POST = apiRoute('/api/v1/templates/[id]/render', async (request: Request, context: RouteContext<'/api/v1/templates/[id]/render'>, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = draftQuerySchema.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const json = await readJsonBody(request);
	if (!json.ok && json.reason === 'too_large') return httpErrorResponse('payload_too_large', `The request body must be at most ${MAX_BODY_BYTES} bytes.`);
	const body = renderBodySchema.safeParse(json.ok ? json.data : null);
	if (!body.success) return invalidInputResponse(body.error);

	const { id } = await context.params;
	const render = query.data.draft ? renderDraftTemplate : renderPublishedTemplate;
	const rendered = await render(access.data.workspaceId, id, body.data.values);
	return rendered.ok ? Response.json(rendered.data) : errorResponse(rendered.error);
});

/** Browser preflight; see `lib/api/cors.ts`. */
export const OPTIONS = preflightRoute('/api/v1/templates/[id]/render', ['POST']);
