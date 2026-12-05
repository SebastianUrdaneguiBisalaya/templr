import { notFound } from 'next/navigation';
import { BreadcrumbLabels } from '@/features/dashboard/components/breadcrumb-labels';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { assetsForRequest } from '@/lib/assets/server';
import { getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { loadAssetsSearchParams } from '../search-params';
import { AssetGallery } from './asset-gallery';
import { AssetUploader } from './asset-uploader';
import { FolderActions } from './folder-actions';

interface AssetFolderContentProps {
	/** The route params: the folder id. */
	readonly params: Promise<{ readonly folderId: string }>;
	/** The page's search params: the page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The body of a folder's page: its name and actions, "Upload images" (into
 * the folder) and its images, newest first. A folder the user cannot see is
 * a 404. It reads the request, so the page renders it inside `<Suspense>`.
 */
export async function AssetFolderContent({ params, searchParams }: AssetFolderContentProps) {
	const t = await getT();
	const [{ folderId }, { cursor }] = await Promise.all([params, loadAssetsSearchParams(searchParams)]);
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const folder = await assetsForRequest.getFolder(workspace.id, folderId);
	if (!folder.ok) {
		if (folder.error.code === 'not_found') notFound();
		return (
			<>
				{/* No name to show: hide the id instead of a breadcrumb skeleton. */}
				<BreadcrumbLabels labels={{ [folderId]: null }} />
				<p className='p-4 text-sm text-destructive'>{t('assets.folders.loadFailed')}</p>
			</>
		);
	}
	const page = await assetsForRequest.list(workspace.id, { cursor: cursor ?? undefined }, folder.data.id);

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<BreadcrumbLabels labels={{ [folder.data.id]: folder.data.name }} />
			<div className='flex items-center justify-between gap-4'>
				<div className='flex min-w-0 items-center gap-1'>
					<h1 className='truncate font-heading text-xl font-medium tracking-tight'>{folder.data.name}</h1>
					<FolderActions folder={folder.data} leaveOnDelete workspaceId={workspace.id} />
				</div>
				<PermissionGate permission={{ action: 'update', resource: 'template' }}>
					<AssetUploader folderId={folder.data.id} workspaceId={workspace.id} />
				</PermissionGate>
			</div>
			<AssetGallery
				cursor={cursor}
				empty={{ description: t('assets.folders.empty.description'), title: t('assets.folders.empty.title') }}
				folderId={folder.data.id}
				page={page}
				workspaceId={workspace.id}
			/>
		</div>
	);
}
