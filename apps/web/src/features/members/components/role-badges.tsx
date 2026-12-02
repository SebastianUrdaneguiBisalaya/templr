import type { WorkspaceRole } from '@templr/auth/permissions';
import { type BadgeTone, ToneBadge } from '@/features/dashboard/components/tone-badge';
import { getT } from '@/lib/i18n';

/** The color of each role. */
const ROLE_TONES: Readonly<Record<WorkspaceRole, BadgeTone>> = { admin: 'blue', editor: 'green', owner: 'violet', viewer: 'gray' };

/** A member's or an invitation's roles, one colored badge each, capitalized (the role names are lowercase to fit in sentences). */
export async function RoleBadges({ roles }: { readonly roles: readonly WorkspaceRole[] }) {
	const t = await getT();
	return (
		<div className='flex flex-wrap gap-1'>
			{roles.map(role => (
				<ToneBadge className='capitalize' key={role} tone={ROLE_TONES[role]}>
					{t(`roles.${role}`)}
				</ToneBadge>
			))}
		</div>
	);
}
