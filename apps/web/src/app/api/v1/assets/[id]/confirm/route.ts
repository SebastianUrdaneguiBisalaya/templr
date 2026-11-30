import { workspaceAssets } from '@templr/assets';
import { apiKeyActor } from '@templr/audit';
import { requireApiKey } from '@templr/auth';
import { errorResponse } from '@/lib/api/responses';
import { apiRoute, preflightRoute } from '@/lib/api/route';

/**
 * `POST /api/v1/assets/:id/confirm`: confirms an upload after the file was
 * sent to the bucket and returns the image with its public URL. 409
 * `upload_missing` when the file is not in the bucket yet. Requires a `write` key.
 */
export const POST = apiRoute('/api/v1/assets/[id]/confirm', async (request: Request, context: RouteContext<'/api/v1/assets/[id]/confirm'>, log) => {
	const access = await requireApiKey(request.headers, { template: ['update'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const { id } = await context.params;
	const asset = await workspaceAssets.confirmUpload(access.data.workspaceId, id, apiKeyActor(access.data.keyId));
	return asset.ok ? Response.json(asset.data) : errorResponse(asset.error);
});

/** Browser preflight; see `lib/api/cors.ts`. */
export const OPTIONS = preflightRoute('/api/v1/assets/[id]/confirm', ['POST']);
