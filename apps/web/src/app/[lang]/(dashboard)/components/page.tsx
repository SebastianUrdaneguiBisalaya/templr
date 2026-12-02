import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ComponentsContent } from '@/features/components/components/components-content';
import { ComponentsSkeleton } from '@/features/components/components/components-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('components.title') };
}

/** `/components`: the reusable components of the active workspace. */
export default function ComponentsPage({ searchParams }: PageProps<'/[lang]/components'>) {
	return (
		<Suspense fallback={<ComponentsSkeleton />}>
			<WorkspaceGate>
				<ComponentsContent searchParams={searchParams} />
			</WorkspaceGate>
		</Suspense>
	);
}
