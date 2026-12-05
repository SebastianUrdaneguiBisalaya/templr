import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AssetFolderContent } from '@/features/assets/components/asset-folder-content';
import { AssetsSkeleton } from '@/features/assets/components/assets-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('assets.title') };
}

/** `/assets/:folderId`: the images of a folder of the active workspace. */
export default function AssetFolderPage({ params, searchParams }: PageProps<'/[lang]/assets/[folderId]'>) {
	return (
		<Suspense fallback={<AssetsSkeleton />}>
			<WorkspaceGate>
				<AssetFolderContent params={params} searchParams={searchParams} />
			</WorkspaceGate>
		</Suspense>
	);
}
