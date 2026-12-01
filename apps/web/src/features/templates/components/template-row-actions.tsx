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
import { EllipsisIcon, Trash2Icon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { deleteTemplateAction } from '@/lib/templates/actions';

interface TemplateRowActionsProps {
	readonly templateId: string;
	readonly templateName: string;
	readonly workspaceId: string;
}

/** The actions of a template row; only roles that can delete templates see them. */
export function TemplateRowActions({ templateId, templateName, workspaceId }: TemplateRowActionsProps) {
	const { t } = useTranslation();
	const [confirming, setConfirming] = useState(false);
	const [pending, startTransition] = useTransition();

	function remove() {
		startTransition(async () => {
			const deleted = await deleteTemplateAction(workspaceId, templateId);
			if (!deleted.ok) {
				toast.add({ title: t('templates.delete.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('templates.delete.done', { name: templateName }), type: 'success' });
			setConfirming(false);
		});
	}

	return (
		<PermissionGate permission={{ action: 'delete', resource: 'template' }}>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label={t('templates.actions')} size='icon-sm' variant='ghost' />}>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					<DropdownMenuItem onClick={() => setConfirming(true)} variant='destructive'>
						<Trash2Icon />
						{t('templates.delete.action')}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<AlertDialog onOpenChange={setConfirming} open={confirming}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('templates.delete.title', { name: templateName })}</AlertDialogTitle>
						<AlertDialogDescription>{t('templates.delete.description')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('templates.delete.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={remove} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('templates.delete.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</PermissionGate>
	);
}
