/**
 * Zod schemas of the dashboard forms, built with the `t` function so the
 * validation messages shown under the fields are translated.
 *
 * @module
 */

import { MAX_WORKSPACE_NAME_LENGTH, MAX_WORKSPACE_SLUG_LENGTH, MIN_WORKSPACE_SLUG_LENGTH, WORKSPACE_SLUG_PATTERN } from '@templr/auth/workspaces/schemas';
import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/** Create a workspace: a required name and an optional slug (empty means none). */
export function createWorkspaceSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('dashboard.workspace.form.nameRequired') })
			.max(MAX_WORKSPACE_NAME_LENGTH, { error: t('dashboard.workspace.form.nameTooLong', { max: MAX_WORKSPACE_NAME_LENGTH }) }),
		slug: z
			.string()
			.trim()
			.refine(slug => slug === '' || (slug.length >= MIN_WORKSPACE_SLUG_LENGTH && slug.length <= MAX_WORKSPACE_SLUG_LENGTH && WORKSPACE_SLUG_PATTERN.test(slug)), {
				error: t('dashboard.workspace.form.slugInvalid', { max: MAX_WORKSPACE_SLUG_LENGTH, min: MIN_WORKSPACE_SLUG_LENGTH }),
			}),
	});
}

/** Values of the create workspace form. */
export type CreateWorkspaceValues = z.infer<ReturnType<typeof createWorkspaceSchema>>;
