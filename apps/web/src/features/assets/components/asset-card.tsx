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
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { Trash2Icon } from 'lucide-react';
import Image from 'next/image';
import { useState, useTransition } from 'react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { deleteAssetAction } from '@/lib/assets/actions';

interface AssetCardProps {
	readonly assetId: string;
	/** Size and upload date, already formatted. */
	readonly details: string;
	/** Where the image is served. */
	readonly url: string;
	readonly workspaceId: string;
}

/** An image of the gallery with its details; roles that can edit templates can delete it after a confirmation. */
export function AssetCard({ assetId, details, url, workspaceId }: AssetCardProps) {
	const { t } = useTranslation();
	const [confirming, setConfirming] = useState(false);
	const [pending, startTransition] = useTransition();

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
				<Image alt='' className='object-contain p-2' fill sizes='(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw' src={url} unoptimized />
			</div>
			<figcaption className='truncate border-t px-3 py-2 text-xs text-muted-foreground'>{details}</figcaption>
			<PermissionGate permission={{ action: 'update', resource: 'template' }}>
				<Button
					aria-label={t('assets.delete.action')}
					className='absolute top-2 right-2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100'
					onClick={() => setConfirming(true)}
					size='icon-sm'
					variant='secondary'
				>
					<Trash2Icon />
				</Button>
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
