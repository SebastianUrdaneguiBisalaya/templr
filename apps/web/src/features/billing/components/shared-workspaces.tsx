import type { UsageOverview } from '@templr/billing';
import { getT } from '@/lib/i18n';

interface SharedWorkspacesProps {
	/** The workspaces the user belongs to without owning them. */
	readonly workspaces: UsageOverview['sharedWorkspaces'];
}

/** The workspaces of others the user belongs to, with whose plan each uses: one row each. Nothing of them counts against the user's plan. */
export async function SharedWorkspaces({ workspaces }: SharedWorkspacesProps) {
	const t = await getT();
	return (
		<ul>
			{workspaces.map(workspace => (
				<li className='flex flex-wrap justify-between gap-2 border-b border-border/60 py-3 text-sm' key={workspace.id}>
					<span>{workspace.name}</span>
					<span className='text-muted-foreground'>{workspace.ownerName ? t('billing.usage.shared.owner', { name: workspace.ownerName }) : t('billing.usage.shared.ownerUnknown')}</span>
				</li>
			))}
		</ul>
	);
}
