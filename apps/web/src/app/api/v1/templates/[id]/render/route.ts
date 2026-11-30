import { requireApiKey } from '@templr/auth';
import { renderStoredTemplate, templateValuesSchema } from '@templr/templates';
import { z } from 'zod';
import { errorResponse, invalidInputResponse } from '@/lib/api/responses';

/** The request body: values for the template placeholders, by key. Missing keys use the placeholder's fallback. */
const renderBodySchema = z.object({ values: templateValuesSchema.optional() });

/**
 * `POST /api/v1/templates/:id/render`: renders a template of the API key's
 * workspace with `{ values }` and returns `{ html, text }`. Rendering only
 * reads, so a `read` key is enough.
 */
export async function POST(request: Request, context: RouteContext<'/api/v1/templates/[id]/render'>): Promise<Response> {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);

	const body = renderBodySchema.safeParse(await readJson(request));
	if (!body.success) return invalidInputResponse(body.error);

	const { id } = await context.params;
	const rendered = await renderStoredTemplate(access.data.workspaceId, id, body.data.values);
	return rendered.ok ? Response.json(rendered.data) : errorResponse(rendered.error);
}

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
