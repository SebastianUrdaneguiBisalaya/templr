/**
 * Renaming a variable of a template draft or changing its fallback, against
 * PostgreSQL. Published versions are immutable and keep their variables.
 *
 * @module
 */

import { recordAuditEvent } from '@templr/audit';
import { db } from '@templr/database';
import { templates } from '@templr/database/schema';
import { and, eq } from 'drizzle-orm';
import { attempt, failure, success, TemplatesError } from '../errors';
import { parseTemplateId, toTemplate } from '../manage/schemas';
import type { TemplatesResult } from '../types';
import { type DraftChange, type StoredDraft, templateVariableService } from './service';

/** Locks the draft (only the `templates` row, never its versions), changes it and saves it in one transaction. */
async function changeDraft<T>(workspaceId: string, templateId: string, change: (draft: StoredDraft) => TemplatesResult<DraftChange<T>>): Promise<TemplatesResult<T>> {
	const id = parseTemplateId(templateId);
	if (!id.ok) return id;
	const draftOf = and(eq(templates.workspaceId, workspaceId), eq(templates.id, id.data));

	const changed = await attempt('Could not update the template.', () =>
		db.transaction(async (tx): Promise<TemplatesResult<T>> => {
			const [row] = await tx.select().from(templates).where(draftOf).limit(1).for('update');
			if (row === undefined) return failure(new TemplatesError('not_found', 'Template not found.'));

			const template = toTemplate(row);
			if (!template.ok) return template;

			const next = change(template.data);
			if (!next.ok) return next;

			await tx.update(templates).set({ document: next.data.document }).where(draftOf);
			return success(next.data.result);
		})
	);
	return changed.ok ? changed.data : changed;
}

const service = templateVariableService({ changeDraft, record: recordAuditEvent });

/**
 * Renames a variable of a template draft, changes its fallback or both, at
 * every occurrence, and records `template.updated` in the audit log.
 * Published versions are not changed. For callers that already authorized the
 * workspace, e.g. with `requireApiKey`.
 *
 * @example
 * ```ts
 * const updated = await updateTemplateVariable(access.data.workspaceId, id, 'name', { key: 'first_name' }, apiKeyActor(access.data.keyId));
 * if (!updated.ok) return errorResponse(updated.error); // 404 / 400 / 409
 * ```
 *
 * @param workspaceId - An authorized workspace id.
 * @param templateId - The template from the request.
 * @param key - The key of the variable to change.
 * @param change - The new key, the new fallback or both.
 * @param actor - Who made the change, for the audit log.
 * @returns The variable as it is now; `not_found` when the template (or another workspace's) or the variable does not exist, `invalid_input`, `conflict` when the new key is taken, `invalid_document` when the stored draft is invalid, or `database_error`.
 */
export const updateTemplateVariable = service.update;
