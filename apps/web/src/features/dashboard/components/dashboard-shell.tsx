'use client';

import type { WorkspaceRole } from '@templr/auth/permissions';
import { SidebarInset, SidebarProvider } from '@templr/ui/components/sidebar';
import type { ReactNode } from 'react';
import { WorkspaceAuthorization } from '@/features/permissions/workspace-authorization';
import { useCurrentUser } from '@/lib/current-user';
import type { WorkspaceOption } from '../workspaces';
import { AppSidebar } from './app-sidebar';
import { BreadcrumbLabelsProvider } from './breadcrumb-labels';
import { EnsureActiveWorkspace } from './ensure-active-workspace';
import { NoWorkspace } from './no-workspace';
import { PageHeader } from './page-header';

interface DashboardShellProps {
	/** The workspace the pages show: the session's active one, or the first one when none is active. */
	readonly activeWorkspaceId: string | null;
	readonly children: ReactNode;
	/** Whether {@link activeWorkspaceId} still has to be saved as the session's active workspace. */
	readonly persistActive: boolean;
	/** The user's roles in the active workspace. */
	readonly roles: readonly WorkspaceRole[];
	readonly workspaces: readonly WorkspaceOption[];
}

/**
 * The frame of every protected page: the user's permissions in the active
 * workspace, the sidebar, and the page with its header. Without workspaces,
 * the page is replaced by an empty state to create one.
 */
export function DashboardShell({ activeWorkspaceId, children, persistActive, roles, workspaces }: DashboardShellProps) {
	const user = useCurrentUser();

	return (
		<WorkspaceAuthorization roles={roles} userId={user.id} workspaceId={activeWorkspaceId}>
			<SidebarProvider>
				<AppSidebar activeWorkspaceId={activeWorkspaceId} workspaces={workspaces} />
				<SidebarInset>
					<BreadcrumbLabelsProvider>
						<PageHeader />
						{workspaces.length === 0 ? <NoWorkspace /> : children}
					</BreadcrumbLabelsProvider>
				</SidebarInset>
			</SidebarProvider>
			{persistActive && activeWorkspaceId && <EnsureActiveWorkspace workspaceId={activeWorkspaceId} />}
		</WorkspaceAuthorization>
	);
}
