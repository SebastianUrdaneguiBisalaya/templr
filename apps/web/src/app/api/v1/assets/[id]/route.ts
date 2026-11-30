import { workspaceAssets } from '@templr/assets';
import { apiKeyActor } from '@templr/audit';
import { requireApiKey } from '@templr/auth';
import { errorResponse } from '@/lib/api/responses';
import { apiRoute, preflightRoute } from '@/lib/api/route';

/**
 * `DELETE /api/v1/assets/:id`: deletes an image of the API key's workspace
 * from the bucket. Templates that use it will show a broken image. Images
 * of other workspaces and malformed ids return 404. Requires a `write` key.
 */
export const DELETE = apiRoute('/api/v1/assets/[id]', async (request: Request, context: RouteContext<'/api/v1/assets/[id]'>, log) => {
	const access = await requireApiKey(request.headers, { template: ['update'] });
	if (!access.ok) return errorResponse(access.error);
	log.workspaceId = access.data.workspaceId;

	const { id } = await context.params;
	const deleted = await workspaceAssets.remove(access.data.workspaceId, id, apiKeyActor(access.data.keyId));
	return deleted.ok ? Response.json(deleted.data) : errorResponse(deleted.error);
});

/** Browser preflight; see `lib/api/cors.ts`. */
export const OPTIONS = preflightRoute('/api/v1/assets/[id]', ['DELETE']);
