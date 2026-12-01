'use client';

import { useTranslation } from '@templr/i18n/react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@templr/ui/components/dropdown-menu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@templr/ui/components/sidebar';
import { toast } from '@templr/ui/components/toast';
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react';
import { useTransition } from 'react';
import { setActiveWorkspaceAction } from '@/lib/workspaces/actions';
import type { WorkspaceOption } from '../workspaces';

interface WorkspaceSwitcherProps {
	/** The active workspace of the session, if any. */
	readonly activeId: string | null;
	/** Every workspace of the signed-in user, by name. */
	readonly workspaces: readonly WorkspaceOption[];
}

/** Shows the active workspace and switches the session to another one; the page refreshes with its data. */
export function WorkspaceSwitcher({ activeId, workspaces }: WorkspaceSwitcherProps) {
	const { t } = useTranslation();
	const { isMobile } = useSidebar();
	const [pending, startTransition] = useTransition();
	const active = workspaces.find(workspace => workspace.id === activeId);
	const label = active?.name ?? (workspaces.length > 0 ? t('dashboard.workspace.select') : t('dashboard.workspace.none'));

	function select(workspaceId: string) {
		if (workspaceId === activeId) return;
		startTransition(async () => {
			const result = await setActiveWorkspaceAction(workspaceId);
			if (!result.ok) toast.add({ title: t('dashboard.workspace.switchFailed'), type: 'error' });
		});
	}

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger disabled={pending || workspaces.length === 0} render={<SidebarMenuButton size='lg' tooltip={label} />}>
						<div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-medium text-sidebar-primary-foreground'>
							{label.charAt(0).toUpperCase()}
						</div>
						<div className='grid flex-1 text-left text-sm leading-tight'>
							<span className='truncate text-xs text-muted-foreground'>{t('dashboard.workspace.label')}</span>
							<span className='truncate font-medium'>{label}</span>
						</div>
						<ChevronsUpDownIcon className='ml-auto' />
					</DropdownMenuTrigger>
					<DropdownMenuContent align='start' className='min-w-56' side={isMobile ? 'bottom' : 'right'}>
						<DropdownMenuGroup>
							<DropdownMenuLabel>{t('dashboard.workspace.label')}</DropdownMenuLabel>
							{workspaces.map(workspace => (
								<DropdownMenuItem key={workspace.id} onClick={() => select(workspace.id)}>
									<span className='truncate'>{workspace.name}</span>
									{workspace.id === activeId && <CheckIcon className='ml-auto' />}
								</DropdownMenuItem>
							))}
						</DropdownMenuGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
