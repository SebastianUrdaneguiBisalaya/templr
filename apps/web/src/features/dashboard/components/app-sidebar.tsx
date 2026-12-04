'use client';

import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarMenu, SidebarRail, SidebarTrigger, useSidebar } from '@templr/ui/components/sidebar';
import { useHotkeys } from '@usehotkeys/react';
import { Logo, LogoMark } from '@/features/brand/logo';
import type { WorkspaceOption } from '../workspaces';
import { CommandPalette } from './command-palette';
import { NavMain } from './nav-main';
import { NavUser } from './nav-user';
import { WorkspaceSwitcher } from './workspace-switcher';

/** The shortcut that collapses and expands the sidebar. */
export const TOGGLE_SIDEBAR_HOTKEY = 'mod+b';

interface AppSidebarProps {
	readonly activeWorkspaceId: string | null;
	/** Whether billing is enabled on the instance. */
	readonly billingEnabled: boolean;
	readonly workspaces: readonly WorkspaceOption[];
}

/**
 * The sidebar of every protected page: logo and toggle, workspace switcher,
 * command palette, main navigation and the signed-in user. Collapses to icons
 * with the toggle or with `⌘B` / `Ctrl+B`.
 */
export function AppSidebar({ activeWorkspaceId, billingEnabled, workspaces }: AppSidebarProps) {
	const { toggleSidebar } = useSidebar();

	useHotkeys(TOGGLE_SIDEBAR_HOTKEY, event => {
		event.preventDefault();
		toggleSidebar();
	});

	return (
		<Sidebar collapsible='icon' variant='inset'>
			<SidebarHeader>
				{/* Left padding only: the toggle's icon lines up with the icons at the right end of the menu buttons below. */}
				<div className='flex h-8 items-center justify-between gap-2 pl-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0'>
					<div className='flex items-center gap-2 group-data-[collapsible=icon]:hidden'>
						<LogoMark />
						<Logo />
					</div>
					<SidebarTrigger />
				</div>
				<WorkspaceSwitcher activeId={activeWorkspaceId} workspaces={workspaces} />
				<SidebarGroup className='p-0'>
					<SidebarGroupContent>
						<SidebarMenu>
							<CommandPalette billingEnabled={billingEnabled} hasWorkspace={activeWorkspaceId !== null} />
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarHeader>
			<SidebarContent>
				<NavMain billingEnabled={billingEnabled} hasWorkspace={activeWorkspaceId !== null} />
			</SidebarContent>
			<SidebarFooter>
				<NavUser />
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}
