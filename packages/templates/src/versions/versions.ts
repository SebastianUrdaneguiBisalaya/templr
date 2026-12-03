/**
 * Publishing templates and reading their published versions. A template's
 * draft is the `document` of the `templates` row, which editors change;
 * publishing copies it into an immutable `template_versions` row. API
 * consumers read the latest published version, so drafts never reach them.
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import { db } from '@templr/database';
import { afterCursor, countOf, cursorOrder, cursorTimestamp, type Page, type PageQuery, pageOf, type SortablePageQuery, toPage } from '@templr/database/pagination';
import { templates, templateVersions } from '@templr/database/schema';
import { and, count, countDistinct, desc, eq, lt, max } from 'drizzle-orm';
import { attempt, failure, success, TemplatesError } from '../errors';
import { authorize } from '../manage/access';
import { parseTemplateId, toTemplate } from '../manage/schemas';
import { resolveComponents } from '../render/resolve';
import type { TemplatesResult } from '../types';
import { nextVersionNumber, type TemplateVersion, type TemplateVersionListQuery, type TemplateVersionSummary, templateVersionNumberSchema, toTemplateVersion } from './schemas';

const versionSummaryColumns = {
	id: templateVersions.id,
	name: templateVersions.name,
	publishedAt: templateVersions.publishedAt,
	templateId: templateVersions.templateId,
	version: templateVersions.version,
	workspaceId: templateVersions.workspaceId,
};

const templateNotFound = () => failure(new TemplatesError('not_found', 'Template not found.'));
const versionNotFound = () => failure(new TemplatesError('not_found', 'Template version not found.'));
const notPublished = () => failure(new TemplatesError('not_found', 'Template not found or not published.'));

/**
 * Publishes the current draft of a template as its next version. Requires
 * `template:update` (`viewer` gets `forbidden`). Concurrent publishes of the
 * same template are serialized by locking its row. Components are frozen: the
 * version stores the content they have now, so later changes to a component
 * reach it only when the template is published again.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @returns The new version, an access error, `not_found` or `invalid_document` when the stored draft is invalid.
 *
 * @example
 * ```ts
 * const published = await publishTemplate(session.data.user.id, params.workspaceId, params.templateId);
 * if (!published.ok) return toResponse(published.error);
 * console.log(published.data.version); // 1, 2, 3...
 * ```
 */
export async function publishTemplate(userId: string, workspaceId: string, templateId: string): Promise<TemplatesResult<TemplateVersion>> {
	const access = await authorize(userId, workspaceId, 'publish');
	if (!access.ok) return access;

	const id = parseTemplateId(templateId);
	if (!id.ok) return id;

	const published = await attempt('Could not publish the template.', () =>
		db.transaction(async tx => {
			const [draft] = await tx
				.select()
				.from(templates)
				.where(and(eq(templates.workspaceId, access.data.workspaceId), eq(templates.id, id.data)))
				.limit(1)
				.for('update');
			if (draft === undefined) return templateNotFound();

			const template = toTemplate(draft);
			if (!template.ok) return template;

			const document = await resolveComponents(access.data.workspaceId, template.data.document, tx);
			if (!document.ok) return document;

			const [latest] = await tx
				.select({ version: max(templateVersions.version) })
				.from(templateVersions)
				.where(and(eq(templateVersions.workspaceId, access.data.workspaceId), eq(templateVersions.templateId, id.data)));

			const [row] = await tx
				.insert(templateVersions)
				.values({
					document: document.data,
					name: template.data.name,
					templateId: template.data.id,
					version: nextVersionNumber(latest?.version ?? null),
					workspaceId: access.data.workspaceId,
				})
				.returning();
			return row === undefined ? failure(new TemplatesError('database_error', 'Could not publish the template.')) : toTemplateVersion(row);
		})
	);
	if (!published.ok) return published;
	if (published.data.ok) {
		const version = published.data.data;
		await recordAuditEvent({
			action: 'template.published',
			actor: userActor(userId),
			metadata: { name: version.name, version: version.version },
			resourceId: version.templateId,
			workspaceId: version.workspaceId,
		});
	}
	return published.data;
}

/**
 * Lists the published versions of a template, newest first, without their
 * documents. Requires `template:read`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @param query - The parsed `cursor` and `limit` (`templateVersionListQuerySchema`).
 * @returns The page of versions (empty when never published), an access error or `not_found`.
 */
export async function listTemplateVersions(userId: string, workspaceId: string, templateId: string, query: TemplateVersionListQuery): Promise<TemplatesResult<Page<TemplateVersionSummary>>> {
	const access = await authorize(userId, workspaceId, 'listVersions');
	if (!access.ok) return access;

	const id = parseTemplateId(templateId);
	if (!id.ok) return id;

	const exists = await attempt('Could not read the template.', () =>
		db
			.select({ id: templates.id })
			.from(templates)
			.where(and(eq(templates.workspaceId, access.data.workspaceId), eq(templates.id, id.data)))
			.limit(1)
	);
	if (!exists.ok) return exists;
	if (exists.data.length === 0) return templateNotFound();

	const filters = and(eq(templateVersions.workspaceId, access.data.workspaceId), eq(templateVersions.templateId, id.data));
	const result = await attempt('Could not list the template versions.', () =>
		Promise.all([
			db
				.select(versionSummaryColumns)
				.from(templateVersions)
				.where(and(filters, query.cursor ? lt(templateVersions.version, query.cursor.version) : undefined))
				.orderBy(desc(templateVersions.version))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(templateVersions).where(filters),
		])
	);
	if (!result.ok) return result;

	const [rows, counted] = result.data;
	return success(pageOf(rows, query.limit, row => ({ version: row.version }), countOf(counted)));
}

/**
 * Reads one published version of a template with its document. Any member may
 * read (`viewer` included).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @param version - The version number from the request, e.g. `3` or `'3'`.
 * @returns The version, or `not_found` when the template or the version does not exist or belongs to another workspace.
 */
export async function getTemplateVersion(userId: string, workspaceId: string, templateId: string, version: number | string): Promise<TemplatesResult<TemplateVersion>> {
	const access = await authorize(userId, workspaceId, 'listVersions');
	if (!access.ok) return access;

	const id = parseTemplateId(templateId);
	const number = templateVersionNumberSchema.safeParse(version);
	if (!id.ok || !number.success) return versionNotFound();

	const rows = await attempt('Could not read the template version.', () =>
		db
			.select()
			.from(templateVersions)
			.where(and(eq(templateVersions.workspaceId, access.data.workspaceId), eq(templateVersions.templateId, id.data), eq(templateVersions.version, number.data)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const row = rows.data[0];
	return row === undefined ? versionNotFound() : toTemplateVersion(row);
}

/**
 * Reads the latest published version of a template, without checking access.
 * Callers must have authorized the workspace already, e.g. with
 * `requireApiKey`, whose `workspaceId` is safe to pass here.
 *
 * @param workspaceId - An authorized workspace id.
 * @param templateId - The template from the request.
 * @returns The version, or `not_found` when the template does not exist, belongs to another workspace or was never published.
 */
export async function readPublishedVersion(workspaceId: string, templateId: string): Promise<TemplatesResult<TemplateVersion>> {
	const id = parseTemplateId(templateId);
	if (!id.ok) return notPublished();

	const rows = await attempt('Could not read the published template.', () =>
		db
			.select()
			.from(templateVersions)
			.where(and(eq(templateVersions.workspaceId, workspaceId), eq(templateVersions.templateId, id.data)))
			.orderBy(desc(templateVersions.version))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const row = rows.data[0];
	return row === undefined ? notPublished() : toTemplateVersion(row);
}

/**
 * Lists the latest published version of every published template of a
 * workspace by when it was last published, newest first unless `query.order`
 * is `asc`, without documents. Templates
 * never published are left out. Does not check access: callers must have
 * authorized the workspace already, e.g. with `requireApiKey`.
 *
 * @param workspaceId - An authorized workspace id.
 * @param query - The parsed `cursor`, `limit` and `order` (`templateListQuerySchema`); the cursor is `(publishedAt, templateId)`.
 */
export async function readPublishedTemplates(workspaceId: string, query: SortablePageQuery): Promise<TemplatesResult<Page<TemplateVersionSummary>>> {
	const latest = db
		.selectDistinctOn([templateVersions.templateId], versionSummaryColumns)
		.from(templateVersions)
		.where(eq(templateVersions.workspaceId, workspaceId))
		.orderBy(templateVersions.templateId, desc(templateVersions.version))
		.as('latest');

	const result = await attempt('Could not list the published templates.', () =>
		Promise.all([
			db
				.select({
					cursorAt: cursorTimestamp(latest.publishedAt),
					id: latest.templateId,
					name: latest.name,
					publishedAt: latest.publishedAt,
					versionId: latest.id,
					version: latest.version,
					workspaceId: latest.workspaceId,
				})
				.from(latest)
				.where(query.cursor ? afterCursor(latest.publishedAt, latest.templateId, query.cursor, query.order) : undefined)
				.orderBy(...cursorOrder(latest.publishedAt, latest.templateId, query.order))
				.limit(query.limit + 1),
			db
				.select({ total: countDistinct(templateVersions.templateId) })
				.from(templateVersions)
				.where(eq(templateVersions.workspaceId, workspaceId)),
		])
	);
	if (!result.ok) return result;

	const [rows, counted] = result.data;
	const page = toPage(rows, query.limit, countOf(counted));
	return success({ ...page, items: page.items.map(({ id, versionId, ...item }) => ({ ...item, id: versionId, templateId: id })) });
}
