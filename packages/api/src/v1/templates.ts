/**
 * The template routes of the REST API v1.
 *
 * @module
 */

import { requireApiKey } from '@templr/auth';
import {
	listTemplateVariables as listDocumentVariables,
	readPublishedTemplates,
	readPublishedVersion,
	readTemplate,
	readTemplates,
	renderDraftTemplate,
	renderPublishedTemplate,
} from '@templr/templates';
import { MAX_BODY_BYTES, readJsonBody } from '../http/body';
import { searchParamsOf } from '../http/draft';
import { errorResponse, httpErrorResponse, invalidInputResponse } from '../http/responses';
import { apiRoute } from '../http/route';
import type { IdRouteContext, StaticRouteContext } from './context';
import { renderBody, templateListQuery, templateQuery } from './schemas';

/**
 * `GET /api/v1/templates?cursor&limit&draft`: lists the templates of the API
 * key's workspace without their documents. By default only published
 * templates, each with its latest version, most recently published first;
 * with `draft=true`, every template with its draft, most recently updated
 * first. Requires a `read` or `write` key.
 */
export const listTemplates = apiRoute('/api/v1/templates', async (request: Request, _context: StaticRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = templateListQuery.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const page = query.data.draft ? await readTemplates(access.data.workspaceId, query.data) : await readPublishedTemplates(access.data.workspaceId, query.data);
	return page.ok ? Response.json(page.data) : errorResponse(page.error);
});

/**
 * `GET /api/v1/templates/:id?draft`: returns a template of the API key's
 * workspace with its document. By default the latest published version
 * (404 when never published); with `draft=true`, the draft. Templates of
 * other workspaces and malformed ids return 404. Requires a `read` or
 * `write` key.
 */
export const getTemplate = apiRoute('/api/v1/templates/[id]', async (request: Request, context: IdRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = templateQuery.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const { id } = await context.params;
	const template = query.data.draft ? await readTemplate(access.data.workspaceId, id) : await readPublishedVersion(access.data.workspaceId, id);
	return template.ok ? Response.json(template.data) : errorResponse(template.error);
});

/**
 * `GET /api/v1/templates/:id/variables?draft`: lists the variables of a
 * template of the API key's workspace as `{ items: [{ key, fallback }] }`,
 * once per key, in document order, without pagination. Reads the same
 * version the render route renders: by default the latest published version
 * (404 when never published); with `draft=true`, the draft. Templates of
 * other workspaces and malformed ids return 404. Requires a `read` or
 * `write` key.
 */
export const listTemplateVariables = apiRoute('/api/v1/templates/[id]/variables', async (request: Request, context: IdRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = templateQuery.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const { id } = await context.params;
	const template = query.data.draft ? await readTemplate(access.data.workspaceId, id) : await readPublishedVersion(access.data.workspaceId, id);
	return template.ok ? Response.json({ items: listDocumentVariables(template.data.document) }) : errorResponse(template.error);
});

/**
 * `POST /api/v1/templates/:id/render?draft`: renders a template of the API
 * key's workspace with `{ values }` and returns `{ html, text }`. By default
 * the latest published version (404 when never published); with
 * `draft=true`, the draft. Rendering only reads, so a `read` key is enough.
 */
export const renderTemplate = apiRoute('/api/v1/templates/[id]/render', async (request: Request, context: IdRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = templateQuery.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const json = await readJsonBody(request);
	if (!json.ok && json.reason === 'too_large') return httpErrorResponse('payload_too_large', `The request body must be at most ${MAX_BODY_BYTES} bytes.`);
	const body = renderBody.safeParse(json.ok ? json.data : null);
	if (!body.success) return invalidInputResponse(body.error);

	const { id } = await context.params;
	const render = query.data.draft ? renderDraftTemplate : renderPublishedTemplate;
	const rendered = await render(access.data.workspaceId, id, body.data.values);
	return rendered.ok ? Response.json(rendered.data) : errorResponse(rendered.error);
});
