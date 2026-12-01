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
import { XIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { cancelInvitationAction } from '@/lib/workspaces/actions';

interface CancelInvitationButtonProps {
	/** Who the invitation was sent to. */
	readonly email: string;
	readonly invitationId: string;
	readonly workspaceId: string;
}

/** Cancels a pending invitation after a confirmation; only roles that can cancel invitations see it. */
export function CancelInvitationButton({ email, invitationId, workspaceId }: CancelInvitationButtonProps) {
	const { t } = useTranslation();
	const [confirming, setConfirming] = useState(false);
	const [pending, startTransition] = useTransition();

	function cancel() {
		startTransition(async () => {
			const canceled = await cancelInvitationAction(workspaceId, invitationId);
			if (!canceled.ok) {
				toast.add({ title: t('members.invitations.cancel.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('members.invitations.cancel.done', { email }), type: 'success' });
			setConfirming(false);
		});
	}

	return (
		<PermissionGate permission={{ action: 'cancel', resource: 'invitation' }}>
			<Button aria-label={t('members.invitations.cancel.action')} onClick={() => setConfirming(true)} size='icon-sm' variant='ghost'>
				<XIcon />
			</Button>
			<AlertDialog onOpenChange={setConfirming} open={confirming}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('members.invitations.cancel.title', { email })}</AlertDialogTitle>
						<AlertDialogDescription>{t('members.invitations.cancel.description')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('members.invitations.cancel.keep')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={cancel} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('members.invitations.cancel.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</PermissionGate>
	);
}
