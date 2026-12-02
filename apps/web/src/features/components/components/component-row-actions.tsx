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
import { useState, useTransition } from 'react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { deleteComponentAction } from '@/lib/components/actions';
import { RenameComponentDialog } from './rename-component-dialog';

interface ComponentRowActionsProps {
	readonly componentId: string;
	readonly componentName: string;
	readonly workspaceId: string;
}

/** The actions of a component row (rename, delete); only roles that can change components see them. */
export function ComponentRowActions({ componentId, componentName, workspaceId }: ComponentRowActionsProps) {
	const { t } = useTranslation();
	const [renaming, setRenaming] = useState(false);
	const [confirming, setConfirming] = useState(false);
	const [pending, startTransition] = useTransition();

	function remove() {
		startTransition(async () => {
			const deleted = await deleteComponentAction(workspaceId, componentId);
			if (!deleted.ok) {
				toast.add({ title: t('components.delete.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('components.delete.done', { name: componentName }), type: 'success' });
			setConfirming(false);
		});
	}

	return (
		<PermissionGate permission={{ action: 'update', resource: 'template' }}>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label={t('components.actions')} size='icon-sm' variant='ghost' />}>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					<DropdownMenuItem onClick={() => setRenaming(true)}>
						<PencilIcon />
						{t('components.rename.action')}
					</DropdownMenuItem>
					<PermissionGate permission={{ action: 'delete', resource: 'template' }}>
						<DropdownMenuItem onClick={() => setConfirming(true)} variant='destructive'>
							<Trash2Icon />
							{t('components.delete.action')}
						</DropdownMenuItem>
					</PermissionGate>
				</DropdownMenuContent>
			</DropdownMenu>
			<RenameComponentDialog componentId={componentId} name={componentName} onOpenChange={setRenaming} open={renaming} workspaceId={workspaceId} />
			<AlertDialog onOpenChange={setConfirming} open={confirming}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('components.delete.title', { name: componentName })}</AlertDialogTitle>
						<AlertDialogDescription>{t('components.delete.description')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('components.delete.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={remove} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('components.delete.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</PermissionGate>
	);
}
