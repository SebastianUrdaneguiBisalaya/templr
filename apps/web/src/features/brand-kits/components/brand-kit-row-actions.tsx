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
import { EllipsisIcon, StarIcon, Trash2Icon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { deleteBrandKitAction, setDefaultBrandKitAction } from '@/lib/brand-kits/actions';

interface BrandKitRowActionsProps {
	readonly brandKitId: string;
	readonly brandKitName: string;
	/** Whether it is the workspace's default brand kit. */
	readonly isDefault: boolean;
	readonly workspaceId: string;
}

/** The actions of a brand kit row (make default, delete); only roles that can change brand kits see them. */
export function BrandKitRowActions({ brandKitId, brandKitName, isDefault, workspaceId }: BrandKitRowActionsProps) {
	const { t } = useTranslation();
	const [confirming, setConfirming] = useState(false);
	const [pending, startTransition] = useTransition();

	function makeDefault() {
		startTransition(async () => {
			const updated = await setDefaultBrandKitAction(workspaceId, brandKitId);
			if (!updated.ok) {
				toast.add({ title: t('brandKits.setDefault.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('brandKits.setDefault.done', { name: brandKitName }), type: 'success' });
		});
	}

	function remove() {
		startTransition(async () => {
			const deleted = await deleteBrandKitAction(workspaceId, brandKitId);
			if (!deleted.ok) {
				toast.add({ title: t('brandKits.delete.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('brandKits.delete.done', { name: brandKitName }), type: 'success' });
			setConfirming(false);
		});
	}

	return (
		<PermissionGate permission={{ action: 'update', resource: 'template' }}>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label={t('brandKits.actions')} disabled={pending} size='icon-sm' variant='ghost' />}>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					{!isDefault && (
						<DropdownMenuItem onClick={makeDefault}>
							<StarIcon />
							{t('brandKits.setDefault.action')}
						</DropdownMenuItem>
					)}
					<PermissionGate permission={{ action: 'delete', resource: 'template' }}>
						<DropdownMenuItem onClick={() => setConfirming(true)} variant='destructive'>
							<Trash2Icon />
							{t('brandKits.delete.action')}
						</DropdownMenuItem>
					</PermissionGate>
				</DropdownMenuContent>
			</DropdownMenu>
			<AlertDialog onOpenChange={setConfirming} open={confirming}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('brandKits.delete.title', { name: brandKitName })}</AlertDialogTitle>
						<AlertDialogDescription>{isDefault ? t('brandKits.delete.descriptionDefault') : t('brandKits.delete.description')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('brandKits.delete.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={remove} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('brandKits.delete.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</PermissionGate>
	);
}
