/**
 * The workspace an OAuth consent belongs to. Pure: no database or auth access.
 *
 * @module
 */

import { z } from 'zod';

const sessionWorkspaceSchema = z.object({ activeOrganizationId: z.uuid() });

/**
 * The workspace a consent is stored for: the active workspace of the session,
 * which the consent page sets to the workspace the user picked. Membership is
 * checked when the workspace is set and again on every MCP request.
 *
 * @param session - The Better Auth session.
 * @returns The workspace id, or `undefined` when the session has no active workspace.
 */
export function consentWorkspaceOf(session: object): string | undefined {
	const parsed = sessionWorkspaceSchema.safeParse(session);
	return parsed.success ? parsed.data.activeOrganizationId : undefined;
}
