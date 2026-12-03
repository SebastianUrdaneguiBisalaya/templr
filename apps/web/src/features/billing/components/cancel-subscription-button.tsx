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
import { useState } from 'react';
import { cancelSubscriptionAction } from '@/lib/billing/actions';

/** "Cancel subscription" and its confirmation. Cancelling is final: it is never charged again. */
export function CancelSubscriptionButton() {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);

	async function cancel() {
		setPending(true);
		const cancelled = await cancelSubscriptionAction();
		setPending(false);
		if (!cancelled.ok) {
			toast.add({ title: t('billing.subscription.cancelFailed'), type: 'error' });
			return;
		}
		setOpen(false);
		toast.add({ title: t('billing.subscription.cancelled'), type: 'success' });
	}

	return (
		<>
			<Button onClick={() => setOpen(true)} size='sm' variant='outline'>
				{t('billing.subscription.cancel')}
			</Button>
			<AlertDialog onOpenChange={setOpen} open={open}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('billing.subscription.cancelTitle')}</AlertDialogTitle>
						<AlertDialogDescription>{t('billing.subscription.cancelDescription')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('billing.subscription.keep')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={cancel} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('billing.subscription.cancelConfirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
