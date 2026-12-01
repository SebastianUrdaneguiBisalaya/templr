'use client';

import { SidebarInset, SidebarProvider } from '@templr/ui/components/sidebar';
import type { ReactNode } from 'react';
import type { WorkspaceOption } from '../workspaces';
import { AppSidebar } from './app-sidebar';
import { PageHeader } from './page-header';

interface DashboardShellProps {
	readonly activeWorkspaceId: string | null;
	readonly children: ReactNode;
	readonly workspaces: readonly WorkspaceOption[];
}

/** The frame of every protected page: the sidebar, and the page with its header. */
export function DashboardShell({ activeWorkspaceId, children, workspaces }: DashboardShellProps) {
	return (
		<SidebarProvider>
			<AppSidebar activeWorkspaceId={activeWorkspaceId} workspaces={workspaces} />
			<SidebarInset>
				<PageHeader />
				{children}
			</SidebarInset>
		</SidebarProvider>
	);
}
