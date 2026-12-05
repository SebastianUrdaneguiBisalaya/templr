import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ConnectedAppsContent } from '@/features/connected-apps/components/connected-apps-content';
import { ConnectedAppsSkeleton } from '@/features/connected-apps/components/connected-apps-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('connectedApps.title') };
}

/** `/connected-apps`: the AI apps the user connected to the active workspace with OAuth. */
export default function ConnectedAppsPage() {
	return (
		<Suspense fallback={<ConnectedAppsSkeleton />}>
			<WorkspaceGate>
				<ConnectedAppsContent />
			</WorkspaceGate>
		</Suspense>
	);
}
