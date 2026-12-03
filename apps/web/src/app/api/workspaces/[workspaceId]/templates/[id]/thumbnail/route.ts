import { thumbnailResponse } from '@templr/api';
import { templatesForRequest } from '@/lib/templates/server';

/** `/api/workspaces/[workspaceId]/templates/[id]/thumbnail`: the rendered draft of a template, for the cards of the list. */
export async function GET(_request: Request, { params }: RouteContext<'/api/workspaces/[workspaceId]/templates/[id]/thumbnail'>): Promise<Response> {
	const { id, workspaceId } = await params;
	return thumbnailResponse(await templatesForRequest.preview(workspaceId, id));
}
