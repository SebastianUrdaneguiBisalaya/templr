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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@templr/ui/components/dropdown-menu';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { EllipsisIcon, FolderInputIcon, LinkIcon, TextIcon, Trash2Icon } from 'lucide-react';
import Image from 'next/image';
import { useState, useTransition } from 'react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { deleteAssetAction } from '@/lib/assets/actions';
import { AssetDetailsDialog } from './asset-details-dialog';
import { MoveAssetDialog } from './move-asset-dialog';

interface AssetCardProps {
	readonly assetId: string;
	/** What the image shows, its alt text; `null` when nobody described it. */
	readonly description: string | null;
	/** Size and upload date, already formatted. */
	readonly details: string;
	/** The image's folder; `null` at the root. */
	readonly folderId: string | null;
	/** Where the image is served. */
	readonly url: string;
	readonly workspaceId: string;
}

/**
 * An image of the gallery with its details; roles that can edit templates
 * can describe it, move it to another folder, or delete it after a confirmation.
 */
export function AssetCard({ assetId, description, details, folderId, url, workspaceId }: AssetCardProps) {
	const { t } = useTranslation();
	const [describing, setDescribing] = useState(false);
	const [moving, setMoving] = useState(false);
	const [confirming, setConfirming] = useState(false);
	const [pending, startTransition] = useTransition();

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(url);
			toast.add({ title: t('assets.copyLink.done'), type: 'success' });
		} catch {
			toast.add({ title: t('assets.copyLink.failed'), type: 'error' });
		}
	}

	function remove() {
		startTransition(async () => {
			const deleted = await deleteAssetAction(workspaceId, assetId);
			if (!deleted.ok) {
				toast.add({ title: t('assets.delete.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('assets.delete.done'), type: 'success' });
			setConfirming(false);
		});
	}

	return (
		<figure className='group relative overflow-hidden rounded-lg border bg-background'>
			<div className='relative aspect-square bg-muted/30'>
				{/* Served as is from the bucket's public URL, which the Next.js image optimizer does not know. */}
				<Image alt={description ?? ''} className='object-contain p-2' fill sizes='(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw' src={url} unoptimized />
			</div>
			<figcaption className='border-t px-3 py-2 text-xs'>
				{description && <p className='truncate text-foreground'>{description}</p>}
				<p className='truncate text-muted-foreground'>{details}</p>
			</figcaption>
			<PermissionGate permission={{ action: 'update', resource: 'template' }}>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								aria-label={t('assets.actions')}
								className='absolute top-2 right-2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 data-popup-open:opacity-100'
								size='icon-sm'
								variant='secondary'
							/>
						}
					>
						<EllipsisIcon />
					</DropdownMenuTrigger>
					<DropdownMenuContent align='end' className='min-w-42'>
						<DropdownMenuItem onClick={() => void copyLink()}>
							<LinkIcon />
							{t('assets.copyLink.action')}
						</DropdownMenuItem>
						<DropdownMenuItem onClick={() => setDescribing(true)}>
							<TextIcon />
							{t('assets.details.action')}
						</DropdownMenuItem>
						<DropdownMenuItem onClick={() => setMoving(true)}>
							<FolderInputIcon />
							{t('assets.move.action')}
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={() => setConfirming(true)} variant='destructive'>
							<Trash2Icon />
							{t('assets.delete.action')}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
				<AssetDetailsDialog assetId={assetId} description={description} onOpenChange={setDescribing} open={describing} workspaceId={workspaceId} />
				<MoveAssetDialog assetId={assetId} folderId={folderId} onOpenChange={setMoving} open={moving} workspaceId={workspaceId} />
				<AlertDialog onOpenChange={setConfirming} open={confirming}>
					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle>{t('assets.delete.title')}</AlertDialogTitle>
							<AlertDialogDescription>{t('assets.delete.description')}</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel disabled={pending}>{t('assets.delete.cancel')}</AlertDialogCancel>
							<AlertDialogAction disabled={pending} onClick={remove} variant='destructive'>
								{pending && <Spinner data-icon='inline-start' />}
								{t('assets.delete.confirm')}
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</PermissionGate>
		</figure>
	);
}
