import { workspaceAssets } from '@templr/assets';
import { requireApiKey } from '@templr/auth';
import { readJsonBody } from '@/lib/api/body';
import { searchParamsOf } from '@/lib/api/draft';
import { errorResponse, httpErrorResponse, invalidInputResponse } from '@/lib/api/responses';
import { apiRoute, preflightRoute } from '@/lib/api/route';
import { assetListQuery, createUploadBody } from '@/lib/api/v1/schemas';

/**
 * `GET /api/v1/assets?cursor&limit`: lists the confirmed images of the API
 * key's workspace, newest first, with their public URLs. Requires a `read`
 * or `write` key.
 */
export const GET = apiRoute('/api/v1/assets', async (request: Request, _context: RouteContext<'/api/v1/assets'>, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = assetListQuery.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const page = await workspaceAssets.list(access.data.workspaceId, query.data);
	return page.ok ? Response.json(page.data) : errorResponse(page.error);
});

/**
 * `POST /api/v1/assets` with `{ contentType, sizeBytes }`: starts an image
 * upload and returns `{ assetId, upload: { url, fields }, url, expiresAt }`.
 * Send `fields` and the file as `multipart/form-data` to `upload.url`, then
 * confirm with `POST /api/v1/assets/:id/confirm`. Requires a `write` key.
 */
export const POST = apiRoute('/api/v1/assets', async (request: Request, _context: RouteContext<'/api/v1/assets'>, log) => {
	const access = await requireApiKey(request.headers, { template: ['update'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const json = await readJsonBody(request);
	if (!json.ok && json.reason === 'too_large') return httpErrorResponse('payload_too_large', 'The request body is too large.');
	const body = createUploadBody.safeParse(json.ok ? json.data : null);
	if (!body.success) return invalidInputResponse(body.error);

	const upload = await workspaceAssets.createUpload(access.data.workspaceId, body.data);
	return upload.ok ? Response.json(upload.data, { status: 201 }) : errorResponse(upload.error);
});

/** Browser preflight; see `lib/api/cors.ts`. */
export const OPTIONS = preflightRoute('/api/v1/assets', ['GET', 'POST']);
