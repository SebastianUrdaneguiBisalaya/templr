import { buttonVariants } from '@templr/ui/components/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { CircleCheckIcon, CreditCardIcon } from 'lucide-react';
import Link from 'next/link';
import { billing, billingForRequest } from '@/lib/billing/server';
import { getT } from '@/lib/i18n';
import { SUBSCRIPTION_PATH } from '../paths';
import { BillingForbidden } from './billing-forbidden';
import { Checkout } from './checkout';

/**
 * The checkout page body: the monthly and annual plans and the payment form. A user whose
 * subscription has not ended (active, or cancelled until its paid period
 * ends) is sent to Billing, where plan changes start (no proration: cancel,
 * then subscribe once the paid period ends). Every signed-in user can use it,
 * even without a workspace. It reads the request, so the page renders it
 * inside `<Suspense>`.
 */
export async function CheckoutContent() {
	const t = await getT();
	// The page answers 404 without billing; this keeps the types honest.
	if (!billing) return null;
	const overview = await billingForRequest.overview();

	if (!overview.ok) {
		return overview.error.code === 'not_found' ? <BillingForbidden /> : <p className='p-4 text-sm text-destructive'>{t('billing.loadFailed')}</p>;
	}

	const { plansByPeriod, subscription } = overview.data;

	return (
		<div className='mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 p-4 md:p-8'>
			<div className='flex flex-col gap-1'>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('billing.checkout.title')}</h1>
				<p className='text-sm text-muted-foreground'>{t('billing.checkout.description')}</p>
			</div>
			{subscription ? (
				<Empty className='rounded-xl'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<CircleCheckIcon />
						</EmptyMedia>
						<EmptyTitle>{t('billing.subscribed.title')}</EmptyTitle>
						<EmptyDescription>{t('billing.subscribed.description')}</EmptyDescription>
					</EmptyHeader>
					<EmptyContent>
						<Link className={buttonVariants({ size: 'sm' })} href={SUBSCRIPTION_PATH}>
							{t('billing.subscribed.manage')}
						</Link>
					</EmptyContent>
				</Empty>
			) : plansByPeriod.monthly.length + plansByPeriod.annual.length === 0 ? (
				<Empty className='rounded-xl'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<CreditCardIcon />
						</EmptyMedia>
						<EmptyTitle>{t('billing.noPlans.title')}</EmptyTitle>
						<EmptyDescription>{t('billing.noPlans.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<Checkout plansByPeriod={plansByPeriod} publicKey={billing.config.publicKey} />
			)}
		</div>
	);
}
