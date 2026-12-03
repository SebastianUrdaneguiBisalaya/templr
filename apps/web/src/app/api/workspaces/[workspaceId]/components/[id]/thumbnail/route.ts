import { thumbnailResponse } from '@templr/api';
import { componentsForRequest } from '@/lib/components/server';

/** `/api/workspaces/[workspaceId]/components/[id]/thumbnail`: the rendered content of a component, for the cards of the list. */
export async function GET(_request: Request, { params }: RouteContext<'/api/workspaces/[workspaceId]/components/[id]/thumbnail'>): Promise<Response> {
	const { id, workspaceId } = await params;
	return thumbnailResponse(await componentsForRequest.preview(workspaceId, id));
}
