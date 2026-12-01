'use client';

import { SidebarInset, SidebarProvider } from '@templr/ui/components/sidebar';
import type { ReactNode } from 'react';
import { BreadcrumbLabelsProvider } from './breadcrumb-labels';
import { PageHeader } from './page-header';

interface DashboardShellProps {
	/** The page; always rendered, it guards itself (`WorkspaceGate`). */
	readonly children: ReactNode;
	/** The sidebar, which loads the session on its own (`SessionSidebar`). */
	readonly sidebar: ReactNode;
}

/**
 * The frame of every protected page: the sidebar, and the page with its
 * header. It reads no request data, so the page is never held behind the
 * session read.
 */
export function DashboardShell({ children, sidebar }: DashboardShellProps) {
	return (
		<SidebarProvider>
			{sidebar}
			<SidebarInset>
				<BreadcrumbLabelsProvider>
					<PageHeader />
					{children}
				</BreadcrumbLabelsProvider>
			</SidebarInset>
		</SidebarProvider>
	);
}
