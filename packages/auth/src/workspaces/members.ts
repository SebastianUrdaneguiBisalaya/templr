/**
 * The members of a workspace one page at a time, for the members page. The
 * query reads the Better Auth tables directly: its `listMembers` endpoint
 * has no cursor pagination.
 *
 * @module
 */

import { db } from '@templr/database';
import { afterCursor, countOf, cursorTimestamp, type Page, type PageQuery, toPage } from '@templr/database/pagination';
import { member, user } from '@templr/database/schema';
import { and, count, desc, eq } from 'drizzle-orm';
import type { WorkspacePermission } from '../authorization/permissions';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, attempt, success } from '../errors';
import type { WorkspaceCaller, WorkspaceMember } from './manage';

/** Every role can read templates, so this permission only checks membership. */
const MEMBERSHIP: WorkspacePermission = { template: ['read'] };

/** A member row as the query selects it, with the cursor timestamp of its join date. */
export interface MemberRow {
	readonly createdAt: Date;
	readonly cursorAt: string;
	readonly email: string;
	readonly id: string;
	readonly image: string | null;
	readonly name: string;
	readonly role: string;
	readonly userId: string;
}

/**
 * Builds a page of members from rows queried with `limit + 1`: the cursor is
 * the join date and membership id of the last member.
 *
 * @param rows - The members, newest first, with one extra row when there is a next page.
 * @param limit - The page size.
 * @param total - Every member of the workspace.
 */
export function toMemberPage(rows: readonly MemberRow[], limit: number, total: number): Page<WorkspaceMember> {
	return toPage(rows, limit, total);
}

/**
 * Lists the members of a workspace with their profiles, newest first by
 * join date, one page at a time. Any member may list them; non-members get
 * `not_found`.
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace.
 * @param query - The parsed `cursor` and `limit`.
 */
export async function listWorkspaceMembersPage(caller: WorkspaceCaller, workspaceId: string, query: PageQuery): Promise<AuthResult<Page<WorkspaceMember>>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, MEMBERSHIP);
	if (!access.ok) return access;

	const filters = eq(member.organizationId, access.data.workspaceId);
	const read = await attempt('Could not list the members.', () =>
		Promise.all([
			db
				.select({
					createdAt: member.createdAt,
					cursorAt: cursorTimestamp(member.createdAt),
					email: user.email,
					id: member.id,
					image: user.image,
					name: user.name,
					role: member.role,
					userId: member.userId,
				})
				.from(member)
				.innerJoin(user, eq(user.id, member.userId))
				.where(and(filters, query.cursor ? afterCursor(member.createdAt, member.id, query.cursor) : undefined))
				.orderBy(desc(member.createdAt), desc(member.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(member).where(filters),
		])
	);
	if (!read.ok) return read;
	const [rows, counted] = read.data;
	return success(toMemberPage(rows, query.limit, countOf(counted)));
}
