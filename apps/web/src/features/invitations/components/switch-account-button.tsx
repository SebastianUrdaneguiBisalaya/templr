'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { authClient } from '@/lib/auth-client';

/** Signs out and reloads the invitation, so the user can sign in with the invited email. */
export function SwitchAccountButton() {
	const { t } = useTranslation();
	const router = useRouter();
	const [pending, startTransition] = useTransition();

	function switchAccount() {
		startTransition(async () => {
			const { error } = await authClient.signOut();
			if (error) {
				toast.add({ title: t('dashboard.user.signOutFailed'), type: 'error' });
				return;
			}
			router.refresh();
		});
	}

	return (
		<Button className='w-full' disabled={pending} onClick={switchAccount} variant='outline'>
			{pending && <Spinner data-icon='inline-start' />}
			{t('invitation.switchAccount')}
		</Button>
	);
}
