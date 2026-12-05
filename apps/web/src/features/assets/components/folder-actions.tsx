'use client';

import { useTranslation } from '@templr/i18n/react';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@templr/ui/components/alert-dialog';
import { Button } from '@templr/ui/components/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@templr/ui/components/dropdown-menu';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { EllipsisIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { deleteAssetFolderAction } from '@/lib/assets/actions';
import { ASSETS_PATH } from '../paths';
import { FolderNameDialog } from './folder-name-dialog';

interface FolderActionsProps {
	readonly folder: { readonly assetCount: number; readonly id: string; readonly name: string };
	/** Go back to the gallery after deleting, e.g. from the folder's own page. */
	readonly leaveOnDelete?: boolean;
	readonly workspaceId: string;
}

/**
 * The actions of a folder (rename, delete); only roles that can change
 * images see them. Deleting asks first, saying how many images go with it.
 */
export function FolderActions({ folder, leaveOnDelete = false, workspaceId }: FolderActionsProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const [renaming, setRenaming] = useState(false);
	const [confirming, setConfirming] = useState(false);
	const [pending, startTransition] = useTransition();

	function remove() {
		startTransition(async () => {
			const deleted = await deleteAssetFolderAction(workspaceId, folder.id);
			if (!deleted.ok) {
				toast.add({ title: t('assets.folders.delete.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('assets.folders.delete.done', { name: folder.name }), type: 'success' });
			setConfirming(false);
			if (leaveOnDelete) router.push(ASSETS_PATH);
		});
	}

	return (
		<PermissionGate permission={{ action: 'update', resource: 'template' }}>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label={t('assets.folders.actions')} size='icon-sm' variant='ghost' />}>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					<DropdownMenuItem onClick={() => setRenaming(true)}>
						<PencilIcon />
						{t('assets.folders.rename.action')}
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => setConfirming(true)} variant='destructive'>
						<Trash2Icon />
						{t('assets.folders.delete.action')}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<FolderNameDialog folder={folder} onOpenChange={setRenaming} open={renaming} workspaceId={workspaceId} />
			<AlertDialog onOpenChange={setConfirming} open={confirming}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('assets.folders.delete.title', { name: folder.name })}</AlertDialogTitle>
						<AlertDialogDescription>
							{folder.assetCount === 0 ? t('assets.folders.delete.descriptionEmpty') : t('assets.folders.delete.description', { count: folder.assetCount })}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('assets.folders.delete.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={remove} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('assets.folders.delete.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</PermissionGate>
	);
}
