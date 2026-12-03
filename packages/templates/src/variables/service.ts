/**
 * The variable operations over their dependencies (the stored drafts and the
 * audit log), so they can run without a database in tests. `update.ts` wires
 * them to PostgreSQL.
 *
 * @module
 */

import type { AuditActor, AuditEventInput } from '@templr/audit/events';
import type { TemplateDocument } from '@templr/render/document';
import type { TemplateVariable } from '@templr/render/variables';
import { success } from '../errors';
import type { TemplatesResult } from '../types';
import { changeTemplateVariable } from './change';
import type { TemplateVariableChange } from './schemas';

/** A stored draft, as {@link TemplateVariableDeps.changeDraft} passes it. */
export interface StoredDraft {
	readonly document: TemplateDocument;
	readonly name: string;
}

/** What a draft change returns: the document to save and the result to pass on. */
export interface DraftChange<T> {
	readonly document: TemplateDocument;
	readonly result: T;
}

/** What the variable operations depend on. */
export interface TemplateVariableDeps {
	/**
	 * Reads the draft of a template of the workspace with its row locked,
	 * runs `change` on it and saves the document it returns, in one
	 * transaction. Nothing is saved when `change` fails. Returns `not_found`
	 * for a missing template or another workspace's, `invalid_document` for an
	 * invalid stored draft, or `database_error`.
	 */
	readonly changeDraft: <T>(workspaceId: string, templateId: string, change: (draft: StoredDraft) => TemplatesResult<DraftChange<T>>) => Promise<TemplatesResult<T>>;
	/** Records audit events (`recordAuditEvent`); never fails. */
	readonly record: (event: AuditEventInput) => Promise<void>;
}

/**
 * Creates the variable operations.
 *
 * @param deps - The stored drafts and the audit log.
 */
export function templateVariableService(deps: TemplateVariableDeps) {
	return {
		/**
		 * Renames a variable of a template draft, changes its fallback or both,
		 * at every occurrence ({@link changeTemplateVariable}), and records
		 * `template.updated` in the audit log.
		 *
		 * @param workspaceId - An authorized workspace id.
		 * @param templateId - The template from the request.
		 * @param key - The key of the variable to change.
		 * @param change - The new key, the new fallback or both.
		 * @param actor - Who made the change, for the audit log.
		 * @returns The variable as it is now, or the errors of {@link TemplateVariableDeps.changeDraft} and {@link changeTemplateVariable}.
		 */
		async update(workspaceId: string, templateId: string, key: string, change: TemplateVariableChange, actor: AuditActor): Promise<TemplatesResult<TemplateVariable>> {
			const updated = await deps.changeDraft(workspaceId, templateId, draft => {
				const changed = changeTemplateVariable(draft.document, key, change);
				return changed.ok ? success({ document: changed.data.document, result: { name: draft.name, variable: changed.data.variable } }) : changed;
			});
			if (!updated.ok) return updated;

			const { name, variable } = updated.data;
			await deps.record({
				action: 'template.updated',
				actor,
				// Detail names avoid "key": the audit log drops details whose name may hold a secret.
				metadata: { documentChanged: true, fallbackChanged: change.fallback !== undefined, name, renamedTo: variable.key === key ? null : variable.key, variable: key },
				resourceId: templateId,
				workspaceId,
			});
			return success(variable);
		},
	};
}
