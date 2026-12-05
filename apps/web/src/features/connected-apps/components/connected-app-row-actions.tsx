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
import { EllipsisIcon, UnplugIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { revokeConnectedAppAction } from '@/lib/connected-apps/actions';

interface ConnectedAppRowActionsProps {
	/** The app's name, or a placeholder for unnamed apps. */
	readonly appName: string;
	readonly clientId: string;
	readonly workspaceId: string;
}

/** The actions of a connected app row: disconnect it after a confirmation. */
export function ConnectedAppRowActions({ appName, clientId, workspaceId }: ConnectedAppRowActionsProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [pending, startTransition] = useTransition();

	function revoke() {
		startTransition(async () => {
			const revoked = await revokeConnectedAppAction(workspaceId, clientId);
			if (!revoked.ok) {
				toast.add({ title: t('connectedApps.revoke.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('connectedApps.revoke.done', { name: appName }), type: 'success' });
			setOpen(false);
		});
	}

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger render={<Button aria-label={t('connectedApps.actions')} size='icon-sm' variant='ghost' />}>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align='end'>
					<DropdownMenuItem onClick={() => setOpen(true)} variant='destructive'>
						<UnplugIcon />
						{t('connectedApps.revoke.action')}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<AlertDialog onOpenChange={setOpen} open={open}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('connectedApps.revoke.title', { name: appName })}</AlertDialogTitle>
						<AlertDialogDescription>{t('connectedApps.revoke.description')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('connectedApps.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={revoke} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('connectedApps.revoke.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
