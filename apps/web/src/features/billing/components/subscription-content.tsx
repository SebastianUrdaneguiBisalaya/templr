import { buttonVariants } from '@templr/ui/components/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { CreditCardIcon } from 'lucide-react';
import Link from 'next/link';
import { billingForRequest } from '@/lib/billing/server';
import { getT } from '@/lib/i18n';
import { CHECKOUT_PATH } from '../paths';
import { BillingForbidden } from './billing-forbidden';
import { CurrentSubscription } from './current-subscription';
import { PaymentHistory } from './payment-history';
import { PlanUsage } from './plan-usage';

/**
 * The Billing page of the dashboard: the current subscription (cancel or
 * change plan) with the usage of its plan, or a way to the checkout; the
 * workspaces of others the user belongs to; and the payment history. Only
 * workspace owners use billing; the backend answers `not_found` to anyone
 * else. It reads the request, so the page renders it inside `<Suspense>`.
 */
export async function SubscriptionContent() {
	const t = await getT();
	const [overview, usage] = await Promise.all([billingForRequest.overview(), billingForRequest.usage()]);

	if (!overview.ok) {
		return overview.error.code === 'not_found' ? <BillingForbidden /> : <p className='p-4 text-sm text-destructive'>{t('billing.loadFailed')}</p>;
	}

	const { payments, plans, subscription } = overview.data;

	return (
		<div className='flex flex-1 flex-col gap-8 p-4'>
			<div className='flex flex-col gap-1'>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('billing.title')}</h1>
				<p className='text-sm text-muted-foreground'>{t('billing.description')}</p>
			</div>
			{subscription ? (
				<CurrentSubscription plans={plans} subscription={subscription} />
			) : (
				<Empty className='rounded-xl border border-dashed'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<CreditCardIcon />
						</EmptyMedia>
						<EmptyTitle>{t('billing.noSubscription.title')}</EmptyTitle>
						<EmptyDescription>{t('billing.noSubscription.description')}</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Link className={buttonVariants({ size: 'sm' })} href={CHECKOUT_PATH}>
							{t('billing.noSubscription.choose')}
						</Link>
					</EmptyContent>
				</Empty>
			)}
			{usage.ok ? <PlanUsage subscribed={subscription !== null} usage={usage.data} /> : <p className='text-sm text-destructive'>{t('billing.usage.loadFailed')}</p>}
			<PaymentHistory payments={payments} />
		</div>
	);
}
