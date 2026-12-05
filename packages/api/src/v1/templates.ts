/**
 * The template routes of the REST API v1.
 *
 * @module
 */

import { apiKeyActor } from '@templr/audit';
import { requireApiKey } from '@templr/auth';
import { configuredQuotas } from '@templr/billing';
import {
	insertTemplate,
	listTemplateVariables as listDocumentVariables,
	readPublishedTemplates,
	readPublishedVersion,
	readTemplate,
	readTemplates,
	renderDraftTemplate,
	renderPublishedTemplate,
	resolveComponents,
	saveTemplate,
	type Template,
	templateEditorUrl,
	updateTemplateVariable as updateDraftVariable,
} from '@templr/templates';
import { z } from 'zod';
import { MAX_BODY_BYTES, readJsonBody } from '../http/body';
import { searchParamsOf } from '../http/draft';
import { errorResponse, httpErrorResponse, invalidInputResponse, quotaErrorResponse } from '../http/responses';
import { apiRoute } from '../http/route';
import type { IdKeyRouteContext, IdRouteContext, StaticRouteContext } from './context';
import { createTemplateBody, renderBody, templateListQuery, templateQuery, updateTemplateBody, updateVariableBody } from './schemas';

/**
 * A template as the write routes send it: with the link that opens it in the
 * editor. `@templr/auth` already requires `BETTER_AUTH_URL` to start, so a
 * missing one throws and `apiRoute` answers `500 internal_error`.
 */
function savedTemplateResponse(template: Template, status: number): Response {
	const appUrl = z.url().parse(process.env.BETTER_AUTH_URL);
	return Response.json({ ...template, editorUrl: templateEditorUrl(appUrl, template.id) }, { status });
}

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
 * `POST /api/v1/templates`: creates a template in the API key's workspace
 * from `{ name, document, brandKitId? }`, as a draft (nothing is published),
 * and returns it with `editorUrl`, the link that opens it in the editor.
 * 400 for an invalid body or a brand kit of another workspace, 422
 * `invalid_document` with every issue when the document does not match the
 * document model. In the cloud, 402 `quota_exceeded` when the plan of the
 * workspace owner allows no more templates. Recorded in the audit log.
 * Requires a `write` key.
 */
export const createTemplate = apiRoute('/api/v1/templates', async (request: Request, _context: StaticRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['create'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const json = await readJsonBody(request);
	if (!json.ok && json.reason === 'too_large') return httpErrorResponse('payload_too_large', `The request body must be at most ${MAX_BODY_BYTES} bytes.`);
	const body = createTemplateBody.safeParse(json.ok ? json.data : null);
	if (!body.success) return invalidInputResponse(body.error);

	if (configuredQuotas) {
		const quota = await configuredQuotas.checkTemplate(access.data.workspaceId, {});
		if (!quota.ok) return quotaErrorResponse(quota.error);
	}

	const created = await insertTemplate(access.data.workspaceId, body.data, apiKeyActor(access.data.keyId));
	return created.ok ? savedTemplateResponse(created.data, 201) : errorResponse(created.error);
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
 * `PATCH /api/v1/templates/:id`: changes the name, the document, the brand
 * kit (`null` for the workspace default) or several of them in the draft of a
 * template of the API key's workspace, like an autosave of the editor:
 * nothing is published. Returns the template with `editorUrl`. 404 when the
 * template does not exist or belongs to another workspace, 400 for an invalid
 * body or a brand kit of another workspace, 422 `invalid_document` like the
 * create route. Recorded in the audit log. Requires a `write` key.
 */
export const updateTemplate = apiRoute('/api/v1/templates/[id]', async (request: Request, context: IdRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['update'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const json = await readJsonBody(request);
	if (!json.ok && json.reason === 'too_large') return httpErrorResponse('payload_too_large', `The request body must be at most ${MAX_BODY_BYTES} bytes.`);
	const body = updateTemplateBody.safeParse(json.ok ? json.data : null);
	if (!body.success) return invalidInputResponse(body.error);

	const { id } = await context.params;
	const saved = await saveTemplate(access.data.workspaceId, id, body.data, apiKeyActor(access.data.keyId));
	return saved.ok ? savedTemplateResponse(saved.data, 200) : errorResponse(saved.error);
});

/**
 * `GET /api/v1/templates/:id/variables?draft`: lists the variables of a
 * template of the API key's workspace as `{ items: [{ key, fallback }] }`,
 * once per key, in document order, without pagination; variables inside
 * components are listed like the template's own. Reads the same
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
	if (!template.ok) return errorResponse(template.error);
	// Published versions store their components already resolved; a draft uses their current content.
	if (!query.data.draft) return Response.json({ items: listDocumentVariables(template.data.document) });
	const document = await resolveComponents(access.data.workspaceId, template.data.document);
	return document.ok ? Response.json({ items: listDocumentVariables(document.data) }) : errorResponse(document.error);
});

/**
 * `POST /api/v1/templates/:id/render?draft`: renders a template of the API
 * key's workspace with `{ values }` and returns `{ html, text }`. By default
 * the latest published version (404 when never published); with
 * `draft=true`, the draft. Rendering only reads, so a `read` key is enough.
 * In the cloud, each successful render counts against the monthly renders
 * of the workspace owner's plan: 402 `quota_exceeded` once they are used up.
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

	const reservation = configuredQuotas ? await configuredQuotas.reserveRender(access.data.workspaceId) : null;
	if (reservation && !reservation.ok) return quotaErrorResponse(reservation.error);

	const { id } = await context.params;
	const render = query.data.draft ? renderDraftTemplate : renderPublishedTemplate;
	const rendered = await render(access.data.workspaceId, id, body.data.values);
	if (rendered.ok) return Response.json(rendered.data);
	// Only successful renders count. If giving it back fails, the month counts one render too many.
	await reservation?.data.release();
	return errorResponse(rendered.error);
});

/**
 * `PATCH /api/v1/templates/:id/variables/:key`: renames a variable of the
 * draft of a template of the API key's workspace, changes its fallback or
 * both, at every occurrence, and returns the variable as `{ key, fallback }`.
 * Published versions are not changed. 404 when the template (or another
 * workspace's) or the variable does not exist, 400 for an invalid body or
 * key, 409 `conflict` when another variable already has the new key.
 * Recorded in the audit log. Requires a `write` key.
 */
export const updateTemplateVariable = apiRoute('/api/v1/templates/[id]/variables/[key]', async (request: Request, context: IdKeyRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['update'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const json = await readJsonBody(request);
	if (!json.ok && json.reason === 'too_large') return httpErrorResponse('payload_too_large', `The request body must be at most ${MAX_BODY_BYTES} bytes.`);
	const body = updateVariableBody.safeParse(json.ok ? json.data : null);
	if (!body.success) return invalidInputResponse(body.error);

	const { id, key } = await context.params;
	const updated = await updateDraftVariable(access.data.workspaceId, id, key, body.data, apiKeyActor(access.data.keyId));
	return updated.ok ? Response.json(updated.data) : errorResponse(updated.error);
});
