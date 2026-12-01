/**
 * Zod schemas of the member forms, built with the `t` function so the
 * validation messages shown under the fields are translated.
 *
 * @module
 */

import { workspaceRoleSchema } from '@templr/auth/workspaces/schemas';
import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/** Invite someone: their email and the role they get. */
export function inviteMemberSchema(t: Translator) {
	return z.object({
		email: z
			.string()
			.trim()
			.pipe(z.email({ error: t('members.invite.emailInvalid') })),
		role: workspaceRoleSchema,
	});
}

/** Values of the invite form. */
export type InviteMemberValues = z.infer<ReturnType<typeof inviteMemberSchema>>;
