/**
 * Zod schemas of the settings forms, built with the `t` function so the
 * validation messages shown under the fields are translated, and the helpers
 * of the audit log.
 *
 * @module
 */

import { AUDIT_ACTIONS, type AuditAction } from '@templr/audit/events';
import { MAX_PROFILE_NAME_LENGTH } from '@templr/auth/profile/schemas';
import { MAX_WORKSPACE_NAME_LENGTH, MAX_WORKSPACE_SLUG_LENGTH, MIN_WORKSPACE_SLUG_LENGTH, WORKSPACE_SLUG_PATTERN } from '@templr/auth/workspaces/schemas';
import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/** Rename a workspace or change its slug: both are required. */
export function workspaceGeneralSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('dashboard.workspace.form.nameRequired') })
			.max(MAX_WORKSPACE_NAME_LENGTH, { error: t('dashboard.workspace.form.nameTooLong', { max: MAX_WORKSPACE_NAME_LENGTH }) }),
		slug: z
			.string()
			.trim()
			.refine(slug => slug.length >= MIN_WORKSPACE_SLUG_LENGTH && slug.length <= MAX_WORKSPACE_SLUG_LENGTH && WORKSPACE_SLUG_PATTERN.test(slug), {
				error: t('dashboard.workspace.form.slugInvalid', { max: MAX_WORKSPACE_SLUG_LENGTH, min: MIN_WORKSPACE_SLUG_LENGTH }),
			}),
	});
}

/** Values of the general settings form. */
export type WorkspaceGeneralValues = z.infer<ReturnType<typeof workspaceGeneralSchema>>;

/** Rename the signed-in user: the name is required. */
export function profileSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('settings.profile.nameRequired') })
			.max(MAX_PROFILE_NAME_LENGTH, { error: t('settings.profile.nameTooLong', { max: MAX_PROFILE_NAME_LENGTH }) }),
	});
}

/** Values of the profile form. */
export type ProfileValues = z.infer<ReturnType<typeof profileSchema>>;

/**
 * Whether `action` is one the app records, so it has a translated label.
 *
 * @param action - The action of a stored event.
 */
export function isAuditAction(action: string): action is AuditAction {
	return Object.hasOwn(AUDIT_ACTIONS, action);
}
