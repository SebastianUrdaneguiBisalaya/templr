'use client';

import type { Translation } from '@templr/i18n';
import { useTranslation } from '@templr/i18n/react';
import { Badge } from '@templr/ui/components/badge';

export type Role = keyof Translation['roles'];

/** The colors of each role, the tones of the role badges of the app. */
const ROLE_CLASSES: Readonly<Record<Role, string>> = {
	admin: 'border-sky-300 bg-sky-50 text-sky-800',
	editor: 'border-emerald-300 bg-emerald-50 text-emerald-800',
	owner: 'border-violet-300 bg-violet-50 text-violet-800',
	viewer: 'border-zinc-300 bg-zinc-50 text-zinc-700',
};

/** A role as the app shows it. */
export function RoleBadge({ role }: { readonly role: Role }) {
	const { t } = useTranslation();

	return (
		<Badge className={`capitalize ${ROLE_CLASSES[role]}`} variant='outline'>
			{t(`roles.${role}`)}
		</Badge>
	);
}
