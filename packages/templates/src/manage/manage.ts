/**
 * Create, read, list, update and delete templates. Every operation checks
 * the caller's workspace access first, then filters every query by
 * `workspaceId`; templates of other workspaces are reported as `not_found`.
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import { brandKitExists } from '@templr/brand-kits';
import { db } from '@templr/database';
import { afterCursor, countOf, cursorOrder, cursorTimestamp, type Page, type SortablePageQuery, toPage } from '@templr/database/pagination';
import { templates, templateVersions } from '@templr/database/schema';
import { sanitizeHtmlBlocks } from '@templr/render/html';
import { and, count, desc, eq } from 'drizzle-orm';
import { attempt, failure, success, TemplatesError } from '../errors';
import type { TemplatesResult } from '../types';
import { authorize } from './access';
import { type CreateTemplateInput, parseCreateInput, parseTemplateId, parseUpdateInput, type Template, type TemplateRow, type TemplateSummary, toTemplate, type UpdateTemplateInput } from './schemas';

const summaryColumns = {
	createdAt: templates.createdAt,
	id: templates.id,
	name: templates.name,
	updatedAt: templates.updatedAt,
	workspaceId: templates.workspaceId,
};

const notFound = () => failure(new TemplatesError('not_found', 'Template not found.'));

function fromRows(rows: TemplatesResult<readonly TemplateRow[]>): TemplatesResult<Template> {
	if (!rows.ok) return rows;
	const row = rows.data[0];
	return row === undefined ? notFound() : toTemplate(row);
}

/**
 * Creates a template. Requires `template:create` (`viewer` gets `forbidden`).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param input - The name and document of the template.
 * @returns The new template, an access error, `invalid_input` or `invalid_document`.
 *
 * @example
 * ```ts
 * const result = await createTemplate(session.data.user.id, params.workspaceId, { document, name: 'Welcome' });
 * if (!result.ok) return toResponse(result.error);
 * ```
 */
export async function createTemplate(userId: string, workspaceId: string, input: CreateTemplateInput): Promise<TemplatesResult<Template>> {
	const access = await authorize(userId, workspaceId, 'create');
	if (!access.ok) return access;

	const parsed = parseCreateInput(input);
	if (!parsed.ok) return parsed;

	const rows = await attempt('Could not create the template.', () =>
		db
			.insert(templates)
			.values({ ...parsed.data, document: sanitizeHtmlBlocks(parsed.data.document), workspaceId: access.data.workspaceId })
			.returning()
	);
	const created = fromRows(rows);
	if (created.ok)
		await recordAuditEvent({ action: 'template.created', actor: userActor(userId), metadata: { name: created.data.name }, resourceId: created.data.id, workspaceId: created.data.workspaceId });
	return created;
}

/**
 * Reads a template with its document. Requires `template:read`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @returns The template, or `not_found` when it does not exist or belongs to another workspace.
 */
export async function getTemplate(userId: string, workspaceId: string, templateId: string): Promise<TemplatesResult<Template>> {
	const access = await authorize(userId, workspaceId, 'get');
	if (!access.ok) return access;
	return await readTemplate(access.data.workspaceId, templateId);
}

/**
 * Reads a template of a workspace with its document, without checking access.
 * Callers must have authorized the workspace already, e.g. with
 * `requireApiKey`, whose `workspaceId` is safe to pass here.
 *
 * @param workspaceId - An authorized workspace id.
 * @param templateId - The template from the request.
 * @returns The template, or `not_found` when it does not exist or belongs to another workspace.
 */
export async function readTemplate(workspaceId: string, templateId: string): Promise<TemplatesResult<Template>> {
	const id = parseTemplateId(templateId);
	if (!id.ok) return id;

	const rows = await attempt('Could not read the template.', () =>
		db
			.select()
			.from(templates)
			.where(and(eq(templates.workspaceId, workspaceId), eq(templates.id, id.data)))
			.limit(1)
	);
	return fromRows(rows);
}

/**
 * Lists the templates of a workspace without their documents by last update,
 * newest first unless `query.order` is `asc`. Requires `template:read`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param query - The parsed `cursor`, `limit` and `order` ({@link templateListQuerySchema}).
 */
export async function listTemplates(userId: string, workspaceId: string, query: SortablePageQuery): Promise<TemplatesResult<Page<TemplateSummary>>> {
	const access = await authorize(userId, workspaceId, 'list');
	if (!access.ok) return access;
	return await readTemplates(access.data.workspaceId, query);
}

/**
 * Lists the templates of a workspace like {@link listTemplates}, without
 * checking access. Callers must have authorized the workspace already, e.g.
 * with `requireApiKey`.
 *
 * @param workspaceId - An authorized workspace id.
 * @param query - The parsed `cursor`, `limit` and `order` ({@link templateListQuerySchema}).
 */
export async function readTemplates(workspaceId: string, query: SortablePageQuery): Promise<TemplatesResult<Page<TemplateSummary>>> {
	const filters = eq(templates.workspaceId, workspaceId);
	const result = await attempt('Could not list the templates.', () =>
		Promise.all([
			db
				.select({ ...summaryColumns, cursorAt: cursorTimestamp(templates.updatedAt) })
				.from(templates)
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

/**
 * Updates the name, the document, the brand kit or several of them; the brand
 * kit must belong to the workspace. Requires `template:update`
 * (`viewer` gets `forbidden`).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @param input - The fields to change; at least one.
 * @returns The updated template, an access error, `not_found`, `invalid_input` or `invalid_document`.
 */
export async function updateTemplate(userId: string, workspaceId: string, templateId: string, input: UpdateTemplateInput): Promise<TemplatesResult<Template>> {
	const access = await authorize(userId, workspaceId, 'update');
	if (!access.ok) return access;

	const id = parseTemplateId(templateId);
	if (!id.ok) return id;

	const parsed = parseUpdateInput(input);
	if (!parsed.ok) return parsed;

	const brandKitId = parsed.data.brandKitId;
	if (brandKitId !== undefined && brandKitId !== null) {
		const exists = await brandKitExists(access.data.workspaceId, brandKitId);
		if (!exists.ok) return failure(new TemplatesError('database_error', 'Could not read the brand kit.', { cause: exists.error }));
		if (!exists.data) return failure(new TemplatesError('invalid_input', 'The brand kit does not exist in this workspace.', { issues: ['brandKitId: Brand kit not found.'] }));
	}

	// The name before a rename, for the audit log.
	const previous =
		parsed.data.name === undefined
			? success(undefined)
			: await attempt('Could not read the template.', () =>
					db
						.select({ name: templates.name })
						.from(templates)
						.where(and(eq(templates.workspaceId, access.data.workspaceId), eq(templates.id, id.data)))
						.limit(1)
				);
	if (!previous.ok) return previous;
	const previousName = previous.data?.[0]?.name;

	const rows = await attempt('Could not update the template.', () =>
		db
			.update(templates)
			.set(parsed.data.document === undefined ? parsed.data : { ...parsed.data, document: sanitizeHtmlBlocks(parsed.data.document) })
			.where(and(eq(templates.workspaceId, access.data.workspaceId), eq(templates.id, id.data)))
			.returning()
	);
	const updated = fromRows(rows);
	if (updated.ok) {
		const renamed = previousName !== undefined && previousName !== updated.data.name;
		await recordAuditEvent({
			action: 'template.updated',
			actor: userActor(userId),
			// Autosaves of the document coalesce into one event per editing session; renames are always recorded.
			coalesce: !renamed,
			metadata: { documentChanged: parsed.data.document !== undefined, name: updated.data.name, ...(renamed ? { previousName } : {}) },
			resourceId: updated.data.id,
			workspaceId: updated.data.workspaceId,
		});
	}
	return updated;
}

/** The id of a deleted template. */
export interface DeletedTemplate {
	readonly id: string;
}

/**
 * Deletes a template and its published versions (a soft delete: the rows
 * are kept, and no query returns them again). Requires `template:delete`
 * (`viewer` gets `forbidden`).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param templateId - The template from the request.
 * @returns The deleted id, an access error or `not_found`.
 */
export async function deleteTemplate(userId: string, workspaceId: string, templateId: string): Promise<TemplatesResult<DeletedTemplate>> {
	const access = await authorize(userId, workspaceId, 'delete');
	if (!access.ok) return access;

	const id = parseTemplateId(templateId);
	if (!id.ok) return id;

	const rows = await attempt('Could not delete the template.', () =>
		db.transaction(async tx => {
			const deleted = await tx
				.delete(templates)
				.where(and(eq(templates.workspaceId, access.data.workspaceId), eq(templates.id, id.data)))
				.returning({ id: templates.id, name: templates.name });
			if (deleted.length > 0) {
				await tx.delete(templateVersions).where(and(eq(templateVersions.workspaceId, access.data.workspaceId), eq(templateVersions.templateId, id.data)));
			}
			return deleted;
		})
	);
	if (!rows.ok) return rows;
	const row = rows.data[0];
	if (row === undefined) return notFound();
	await recordAuditEvent({ action: 'template.deleted', actor: userActor(userId), metadata: { name: row.name }, resourceId: row.id, workspaceId: access.data.workspaceId });
	return success({ id: row.id });
}
