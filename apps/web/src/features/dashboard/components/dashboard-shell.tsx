'use client';

import { SidebarInset, SidebarProvider } from '@templr/ui/components/sidebar';
import { UploadProvider } from '@upflowi/react';
import type { ReactNode } from 'react';
import { UploadToasts } from '@/features/assets/components/upload-toasts';
import { assetUploads } from '@/features/assets/uploads';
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
 * session read. It also holds the image uploads and their toasts, so an upload
 * keeps running while the user moves between pages; leaving the dashboard
 * cancels them.
 */
export function DashboardShell({ children, sidebar }: DashboardShellProps) {
	return (
		<UploadProvider store={assetUploads}>
			<SidebarProvider>
				{sidebar}
				<SidebarInset>
					<BreadcrumbLabelsProvider>
						<PageHeader />
						{children}
					</BreadcrumbLabelsProvider>
				</SidebarInset>
			</SidebarProvider>
			<UploadToasts />
		</UploadProvider>
	);
}
