/**
 * The template list of the web app: the templates of a workspace with their
 * publication status, searchable by name. The REST API keeps its own lists
 * (`readTemplates`, `readPublishedTemplates`), so its contract does not change.
 *
 * @module
 */

import { db } from '@templr/database';
import { afterCursor, countOf, cursorOrder, cursorTimestamp, type Page, toPage } from '@templr/database/pagination';
import { templates, templateVersions } from '@templr/database/schema';
import { and, count, desc, eq, ilike } from 'drizzle-orm';
import { attempt, success } from '../errors';
import { authorize } from '../manage/access';
import type { TemplatesResult } from '../types';
import { namePattern, type TemplateBrowseQuery, type TemplateListItem } from './schemas';

/**
 * Lists the templates of a workspace by last update, newest first unless
 * `query.order` is `asc`, with their latest published version. Any member may list (`viewer` included).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param query - The parsed `templateBrowseQuerySchema`.
 */
export async function browseTemplates(userId: string, workspaceId: string, query: TemplateBrowseQuery): Promise<TemplatesResult<Page<TemplateListItem>>> {
	const access = await authorize(userId, workspaceId, 'list');
	if (!access.ok) return access;

	const latest = db
		.selectDistinctOn([templateVersions.templateId], { publishedAt: templateVersions.publishedAt, templateId: templateVersions.templateId, version: templateVersions.version })
		.from(templateVersions)
		.where(eq(templateVersions.workspaceId, access.data.workspaceId))
		.orderBy(templateVersions.templateId, desc(templateVersions.version))
		.as('latest');
	const filters = and(eq(templates.workspaceId, access.data.workspaceId), query.q ? ilike(templates.name, namePattern(query.q)) : undefined);

	const result = await attempt('Could not list the templates.', () =>
		Promise.all([
			db
				.select({
					createdAt: templates.createdAt,
					cursorAt: cursorTimestamp(templates.updatedAt),
					id: templates.id,
					latestVersion: latest.version,
					name: templates.name,
					publishedAt: latest.publishedAt,
					updatedAt: templates.updatedAt,
					workspaceId: templates.workspaceId,
				})
				.from(templates)
				.leftJoin(latest, eq(latest.templateId, templates.id))
				.where(and(filters, query.cursor ? afterCursor(templates.updatedAt, templates.id, query.cursor, query.order) : undefined))
				.orderBy(...cursorOrder(templates.updatedAt, templates.id, query.order))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(templates).where(filters),
		])
	);
	if (!result.ok) return result;

	const [rows, counted] = result.data;
	return success(toPage(rows, query.limit, countOf(counted)));
}
