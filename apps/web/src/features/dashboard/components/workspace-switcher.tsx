'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@templr/ui/components/dropdown-menu';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '@templr/ui/components/sidebar';
import { toast } from '@templr/ui/components/toast';
import { BuildingIcon, CheckIcon, ChevronsUpDownIcon, PlusIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { setActiveWorkspaceAction } from '@/lib/workspaces/actions';
import { initialsOf } from '../initials';
import type { WorkspaceOption } from '../workspaces';
import { CreateWorkspaceDialog } from './create-workspace-dialog';

interface WorkspaceSwitcherProps {
	/** The active workspace of the session, if any. */
	readonly activeId: string | null;
	/** Every workspace of the signed-in user, by name. */
	readonly workspaces: readonly WorkspaceOption[];
}

/**
 * Shows the active workspace and switches the session to another one; the page
 * refreshes with its data. Without workspaces it shows an empty state. Both
 * offer creating a workspace in a dialog.
 */
export function WorkspaceSwitcher({ activeId, workspaces }: WorkspaceSwitcherProps) {
	const { t } = useTranslation();
	const { isMobile } = useSidebar();
	const [pending, startTransition] = useTransition();
	const [menuOpen, setMenuOpen] = useState(false);
	const [creating, setCreating] = useState(false);
	const active = workspaces.find(workspace => workspace.id === activeId);
	const label = active?.name ?? (workspaces.length > 0 ? t('dashboard.workspace.select') : t('dashboard.workspace.none'));

	function select(workspaceId: string) {
		if (workspaceId === activeId) return;
		startTransition(async () => {
			const result = await setActiveWorkspaceAction(workspaceId);
			if (!result.ok) toast.add({ title: t('dashboard.workspace.switchFailed'), type: 'error' });
		});
	}

	function openCreate() {
		setMenuOpen(false);
		setCreating(true);
	}

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu onOpenChange={setMenuOpen} open={menuOpen}>
					<DropdownMenuTrigger disabled={pending} render={<SidebarMenuButton size='lg' tooltip={label} />}>
						<div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sm font-medium text-sidebar-primary-foreground'>
							{active ? initialsOf(active.name) || <BuildingIcon /> : <BuildingIcon />}
						</div>
						<div className='grid flex-1 text-left text-sm leading-tight'>
							<span className='truncate text-xs text-muted-foreground'>{t('dashboard.workspace.label')}</span>
							<span className='truncate font-medium'>{label}</span>
						</div>
						<ChevronsUpDownIcon className='ml-auto' />
					</DropdownMenuTrigger>
					<DropdownMenuContent align='start' className='min-w-64' side={isMobile ? 'bottom' : 'right'}>
						{workspaces.length === 0 ? (
							<Empty className='gap-4 p-4'>
								<EmptyHeader>
									<EmptyMedia variant='icon'>
										<BuildingIcon />
									</EmptyMedia>
									<EmptyTitle>{t('dashboard.workspace.empty.title')}</EmptyTitle>
									<EmptyDescription>{t('dashboard.workspace.empty.description')}</EmptyDescription>
								</EmptyHeader>
								<EmptyContent>
									<Button onClick={openCreate} size='sm'>
										<PlusIcon />
										{t('dashboard.workspace.create')}
									</Button>
								</EmptyContent>
							</Empty>
						) : (
							<>
								<DropdownMenuGroup>
									<DropdownMenuLabel>{t('dashboard.workspace.label')}</DropdownMenuLabel>
									{workspaces.map(workspace => (
										<DropdownMenuItem key={workspace.id} onClick={() => select(workspace.id)}>
											<span className='truncate'>{workspace.name}</span>
											{workspace.id === activeId && <CheckIcon className='ml-auto' />}
										</DropdownMenuItem>
									))}
								</DropdownMenuGroup>
								<DropdownMenuSeparator />
								<DropdownMenuItem onClick={openCreate}>
									<PlusIcon />
									{t('dashboard.workspace.create')}
								</DropdownMenuItem>
							</>
						)}
					</DropdownMenuContent>
				</DropdownMenu>
				<CreateWorkspaceDialog onOpenChange={setCreating} open={creating} />
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
