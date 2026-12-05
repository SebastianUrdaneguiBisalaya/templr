import { PermissionGate } from '@/features/permissions/permission-gate';
import { assetsForRequest } from '@/lib/assets/server';
import { getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { loadAssetsSearchParams } from '../search-params';
import { AssetGallery } from './asset-gallery';
import { AssetUploader } from './asset-uploader';
import { FolderCard } from './folder-card';
import { NewFolderButton } from './new-folder-button';

interface AssetsContentProps {
	/** The page's search params: the page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The assets page body: "New folder", "Upload images", the folders of the
 * active workspace and the images outside any folder, newest first. It reads
 * the request, so the page renders it inside `<Suspense>`.
 */
export async function AssetsContent({ searchParams }: AssetsContentProps) {
	const t = await getT();
	const { cursor } = await loadAssetsSearchParams(searchParams);
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const [folders, page] = await Promise.all([assetsForRequest.listFolders(workspace.id), assetsForRequest.list(workspace.id, { cursor: cursor ?? undefined }, null)]);
	const hasFolders = folders.ok && folders.data.length > 0;

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div className='flex items-center justify-between gap-4'>
				<div>
					<h1 className='font-heading text-xl font-medium tracking-tight'>{t('assets.title')}</h1>
					<p className='text-sm text-muted-foreground'>{t('assets.description')}</p>
				</div>
				<PermissionGate permission={{ action: 'update', resource: 'template' }}>
					<div className='flex items-center gap-2'>
						<NewFolderButton workspaceId={workspace.id} />
						<AssetUploader folderId={null} workspaceId={workspace.id} />
					</div>
				</PermissionGate>
			</div>
			{!folders.ok && <p className='text-sm text-destructive'>{t('assets.folders.loadFailed')}</p>}
			{hasFolders && (
				<section aria-label={t('assets.folders.title')} className='flex flex-col gap-2'>
					<h2 className='text-sm font-medium'>{t('assets.folders.title')}</h2>
					<ul className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'>
						{folders.data.map(folder => (
							<li key={folder.id}>
								<FolderCard folder={folder} workspaceId={workspace.id} />
							</li>
						))}
					</ul>
				</section>
			)}
			<section aria-label={t('assets.images')} className='flex flex-1 flex-col gap-4'>
				{hasFolders && <h2 className='text-sm font-medium'>{t('assets.images')}</h2>}
				<AssetGallery cursor={cursor} empty={{ description: t('assets.empty.description'), title: t('assets.empty.title') }} folderId={null} page={page} workspaceId={workspace.id} />
			</section>
		</div>
	);
}
