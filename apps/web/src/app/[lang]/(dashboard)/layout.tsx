import { Suspense } from 'react';
import { AppSidebarSkeleton } from '@/features/dashboard/components/app-sidebar-skeleton';
import { DashboardShell } from '@/features/dashboard/components/dashboard-shell';
import { SessionSidebar } from '@/features/dashboard/components/session-sidebar';
import { ThemeProvider } from '@/lib/theme/theme-provider';

/**
 * Every protected page. The proxy redirects to sign-in without a valid session
 * (read from the cookie cache); the sidebar and each page (`WorkspaceGate`)
 * still validate the session on the server, inside their own `<Suspense>`. The layout always renders the page,
 * so Next.js can validate its instant navigation.
 */
export default function DashboardLayout({ children }: LayoutProps<'/[lang]'>) {
	return (
		<ThemeProvider>
			<DashboardShell
				sidebar={
					<Suspense fallback={<AppSidebarSkeleton />}>
						<SessionSidebar />
					</Suspense>
				}
			>
				{children}
			</DashboardShell>
		</ThemeProvider>
	);
}
