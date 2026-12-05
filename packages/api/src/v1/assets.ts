/**
 * The asset (image) routes of the REST API v1.
 *
 * @module
 */

import { workspaceAssets } from '@templr/assets';
import { apiKeyActor } from '@templr/audit';
import { requireApiKey } from '@templr/auth';
import { configuredQuotas } from '@templr/billing';
import { readJsonBody } from '../http/body';
import { searchParamsOf } from '../http/draft';
import { errorResponse, httpErrorResponse, invalidInputResponse, quotaErrorResponse } from '../http/responses';
import { apiRoute } from '../http/route';
import type { IdRouteContext, StaticRouteContext } from './context';
import { assetListQuery, createUploadBody } from './schemas';

/**
 * `GET /api/v1/assets?cursor&limit`: lists the confirmed images of the API
 * key's workspace, newest first, with their public URLs. Requires a `read`
 * or `write` key.
 */
export const listAssets = apiRoute('/api/v1/assets', async (request: Request, _context: StaticRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['read'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const query = assetListQuery.safeParse(searchParamsOf(request));
	if (!query.success) return invalidInputResponse(query.error);

	const page = await workspaceAssets.list(access.data.workspaceId, query.data);
	return page.ok ? Response.json(page.data) : errorResponse(page.error);
});

/**
 * `POST /api/v1/assets` with `{ contentType, sizeBytes, name? }`: starts an image
 * upload and returns `{ assetId, upload: { url, fields }, url, expiresAt }`.
 * Send `fields` and the file as `multipart/form-data` to `upload.url`, then
 * confirm with `POST /api/v1/assets/:id/confirm`. Requires a `write` key.
 * In the cloud, 402 `quota_exceeded` when the image does not fit the storage
 * of the workspace owner's plan.
 */
export const createAssetUpload = apiRoute('/api/v1/assets', async (request: Request, _context: StaticRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['update'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const json = await readJsonBody(request);
	if (!json.ok && json.reason === 'too_large') return httpErrorResponse('payload_too_large', 'The request body is too large.');
	const body = createUploadBody.safeParse(json.ok ? json.data : null);
	if (!body.success) return invalidInputResponse(body.error);

	if (configuredQuotas) {
		const quota = await configuredQuotas.checkStorage(access.data.workspaceId, body.data.sizeBytes, {});
		if (!quota.ok) return quotaErrorResponse(quota.error);
	}

	const upload = await workspaceAssets.createUpload(access.data.workspaceId, body.data);
	return upload.ok ? Response.json(upload.data, { status: 201 }) : errorResponse(upload.error);
});

/**
 * `DELETE /api/v1/assets/:id`: deletes an image of the API key's workspace
 * from the bucket. Templates that use it will show a broken image. Images
 * of other workspaces and malformed ids return 404. Requires a `write` key.
 */
export const deleteAsset = apiRoute('/api/v1/assets/[id]', async (request: Request, context: IdRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['update'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const { id } = await context.params;
	const deleted = await workspaceAssets.remove(access.data.workspaceId, id, apiKeyActor(access.data.keyId));
	return deleted.ok ? Response.json(deleted.data) : errorResponse(deleted.error);
});

/**
 * `POST /api/v1/assets/:id/confirm`: confirms an upload after the file was
 * sent to the bucket and returns the image with its public URL. 409
 * `upload_missing` when the file is not in the bucket yet. Requires a `write` key.
 */
export const confirmAssetUpload = apiRoute('/api/v1/assets/[id]/confirm', async (request: Request, context: IdRouteContext, log) => {
	const access = await requireApiKey(request.headers, { template: ['update'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const { id } = await context.params;
	const asset = await workspaceAssets.confirmUpload(access.data.workspaceId, id, apiKeyActor(access.data.keyId));
	return asset.ok ? Response.json(asset.data) : errorResponse(asset.error);
});
