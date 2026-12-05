import type { AssetFolder } from '@templr/assets';
import { FolderIcon } from 'lucide-react';
import Link from 'next/link';
import { getT } from '@/lib/i18n';
import { assetFolderPath } from '../paths';
import { FolderActions } from './folder-actions';

interface FolderCardProps {
	readonly folder: AssetFolder;
	readonly workspaceId: string;
}

/** A folder of the gallery: opens its images; roles that can change images see its actions. */
export async function FolderCard({ folder, workspaceId }: FolderCardProps) {
	const t = await getT();

	return (
		<div className='group relative flex items-center gap-3 rounded-lg border bg-background px-3 py-2.5 transition-colors hover:bg-muted/40'>
			<FolderIcon className='size-5 shrink-0 text-muted-foreground' />
			<div className='min-w-0 flex-1'>
				<Link className='block truncate text-sm font-medium after:absolute after:inset-0' href={assetFolderPath(folder.id)}>
					{folder.name}
				</Link>
				<p className='text-xs text-muted-foreground'>{t('assets.folders.images', { count: folder.assetCount })}</p>
			</div>
			<div className='relative'>
				<FolderActions folder={folder} workspaceId={workspaceId} />
			</div>
		</div>
	);
}
