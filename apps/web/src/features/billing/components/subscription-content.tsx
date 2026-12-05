import { buttonVariants } from '@templr/ui/components/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { CreditCardIcon } from 'lucide-react';
import Link from 'next/link';
import { PageSection } from '@/features/dashboard/components/page-section';
import { billingForRequest } from '@/lib/billing/server';
import { getT } from '@/lib/i18n';
import { CHECKOUT_PATH } from '../paths';
import { BillingForbidden } from './billing-forbidden';
import { CurrentSubscription } from './current-subscription';
import { PaymentHistory } from './payment-history';
import { PlanUsage } from './plan-usage';
import { SharedWorkspaces } from './shared-workspaces';

/**
 * The Billing page of the dashboard, one section under another: the current
 * subscription (cancel) or a way to the checkout; the usage of the user's
 * plan; the payment history; and the workspaces of others the user belongs
 * to. Only workspace owners use billing; the backend answers `not_found` to
 * anyone else. It reads the request, so the page renders it inside
 * `<Suspense>`.
 */
export async function SubscriptionContent() {
	const t = await getT();
	const [overview, usage] = await Promise.all([billingForRequest.overview(), billingForRequest.usage()]);

	if (!overview.ok) {
		return overview.error.code === 'not_found' ? <BillingForbidden /> : <p className='p-4 text-sm text-destructive'>{t('billing.loadFailed')}</p>;
	}

	const { payments, plans, subscription } = overview.data;
	const usageFailed = <p className='text-sm text-destructive'>{t('billing.usage.loadFailed')}</p>;

	return (
		<div className='flex flex-1 flex-col px-4 pt-4 pb-16 sm:px-8 sm:pt-10'>
			<div className='flex max-w-5xl flex-col'>
				<div className='flex flex-col gap-1 pb-8'>
					<h1 className='font-heading text-xl font-medium tracking-tight'>{t('billing.title')}</h1>
					<p className='text-sm text-muted-foreground'>{t('billing.description')}</p>
				</div>
				<PageSection description={t('billing.subscription.description')} title={t('billing.subscription.title')}>
					{subscription ? (
						<CurrentSubscription plans={plans} subscription={subscription} />
					) : (
						<Empty className='items-start p-0 text-left'>
							<EmptyHeader className='items-start text-left'>
								<EmptyMedia variant='icon'>
									<CreditCardIcon />
								</EmptyMedia>
								<EmptyTitle>{t('billing.noSubscription.title')}</EmptyTitle>
								<EmptyDescription>{t('billing.noSubscription.description')}</EmptyDescription>
							</EmptyHeader>
							<EmptyContent className='items-start'>
								<Link className={buttonVariants({ size: 'sm' })} href={CHECKOUT_PATH}>
									{t('billing.noSubscription.choose')}
								</Link>
							</EmptyContent>
						</Empty>
					)}
				</PageSection>
				{subscription && (
					<PageSection description={t('billing.usage.description')} title={t('billing.usage.title')}>
						{usage.ok ? <PlanUsage usage={usage.data} /> : usageFailed}
					</PageSection>
				)}
				<PageSection description={t('billing.payments.description')} title={t('billing.payments.title')}>
					<PaymentHistory payments={payments} />
				</PageSection>
				{usage.ok && usage.data.sharedWorkspaces.length > 0 && (
					<PageSection description={t('billing.usage.shared.description')} title={t('billing.usage.shared.title')}>
						<SharedWorkspaces workspaces={usage.data.sharedWorkspaces} />
					</PageSection>
				)}
			</div>
		</div>
	);
}
