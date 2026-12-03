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
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AUTH_PATHS } from '@/features/auth/paths';
import { authClient } from '@/lib/auth-client';
import { deleteAccountAction } from '@/lib/profile/actions';

/**
 * "Delete account" and its confirmation. Once the account is deleted the
 * browser signs out, which also clears the cached session cookie.
 */
export function DeleteAccountButton() {
	const { t } = useTranslation();
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);

	async function remove() {
		setPending(true);
		const deleted = await deleteAccountAction();
		if (!deleted.ok) {
			setPending(false);
			toast.add({ title: t(deleted.error.code === 'conflict' ? 'settings.deleteAccount.onlyOwner' : 'settings.deleteAccount.failed'), type: 'error' });
			return;
		}
		await authClient.signOut();
		router.replace(AUTH_PATHS.signIn);
		router.refresh();
	}

	return (
		<>
			<Button onClick={() => setOpen(true)} size='sm' variant='destructive'>
				{t('settings.deleteAccount.action')}
			</Button>
			<AlertDialog onOpenChange={setOpen} open={open}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('settings.deleteAccount.confirmTitle')}</AlertDialogTitle>
						<AlertDialogDescription>{t('settings.deleteAccount.confirmDescription')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('settings.deleteAccount.keep')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={remove} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('settings.deleteAccount.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
