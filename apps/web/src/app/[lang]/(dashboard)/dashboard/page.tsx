import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('dashboard.title') };
}

/** Empty for now: the first page of the platform, where users land after signing in. */
export default function DashboardPage() {
	return (
		<Suspense>
			<WorkspaceGate>
				<div className='flex-1 p-4' />
			</WorkspaceGate>
		</Suspense>
	);
}
