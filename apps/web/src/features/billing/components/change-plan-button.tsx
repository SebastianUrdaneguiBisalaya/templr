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
import { cancelSubscriptionAction } from '@/lib/billing/actions';
import { CHECKOUT_PATH } from '../paths';

/**
 * "Change plan": plans are not prorated, so it cancels the current
 * subscription (after a confirmation) and opens the checkout to choose the
 * new plan.
 */
export function ChangePlanButton() {
	const { t } = useTranslation();
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);

	async function changePlan() {
		setPending(true);
		const cancelled = await cancelSubscriptionAction();
		if (!cancelled.ok) {
			setPending(false);
			toast.add({ title: t('billing.subscription.cancelFailed'), type: 'error' });
			return;
		}
		router.push(CHECKOUT_PATH);
	}

	return (
		<>
			<Button onClick={() => setOpen(true)} size='sm'>
				{t('billing.subscription.changePlanButton')}
			</Button>
			<AlertDialog onOpenChange={setOpen} open={open}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('billing.subscription.changePlanTitle')}</AlertDialogTitle>
						<AlertDialogDescription>{t('billing.subscription.changePlanDescription')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('billing.subscription.keep')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={changePlan} variant='destructive'>
							{pending && <Spinner data-icon='inline-start' />}
							{t('billing.subscription.changePlanConfirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
