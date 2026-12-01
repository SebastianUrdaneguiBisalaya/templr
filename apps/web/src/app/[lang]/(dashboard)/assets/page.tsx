import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AssetsContent } from '@/features/assets/components/assets-content';
import { AssetsSkeleton } from '@/features/assets/components/assets-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('assets.title') };
}

/** `/assets`: the images of the active workspace. */
export default function AssetsPage({ searchParams }: PageProps<'/[lang]/assets'>) {
	return (
		<Suspense fallback={<AssetsSkeleton />}>
			<WorkspaceGate>
				<AssetsContent searchParams={searchParams} />
			</WorkspaceGate>
		</Suspense>
	);
}
