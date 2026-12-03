'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { AFTER_SIGN_IN_PATH } from '@/features/auth/paths';
import { acceptInvitationAction, setActiveWorkspaceAction } from '@/lib/workspaces/actions';

interface AcceptInvitationButtonProps {
	readonly invitationId: string;
	readonly workspaceName: string;
}

/** Joins the workspace of the invitation, makes it the active one and opens the templates, the start page. */
export function AcceptInvitationButton({ invitationId, workspaceName }: AcceptInvitationButtonProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const [pending, startTransition] = useTransition();

	function accept() {
		startTransition(async () => {
			const accepted = await acceptInvitationAction(invitationId);
			if (!accepted.ok) {
				toast.add({ title: t('invitation.acceptFailed'), type: 'error' });
				return;
			}
			await setActiveWorkspaceAction(accepted.data.workspaceId);
			toast.add({ title: t('invitation.accepted', { workspace: workspaceName }), type: 'success' });
			router.push(AFTER_SIGN_IN_PATH);
		});
	}

	return (
		<Button className='w-full' disabled={pending} onClick={accept}>
			{pending && <Spinner data-icon='inline-start' />}
			{t('invitation.accept')}
		</Button>
	);
}
