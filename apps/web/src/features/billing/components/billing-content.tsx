import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { CreditCardIcon, LockIcon } from 'lucide-react';
import { billing, billingForRequest } from '@/lib/billing/server';
import { getT } from '@/lib/i18n';
import { Checkout } from './checkout';
import { CurrentSubscription } from './current-subscription';
import { PaymentHistory } from './payment-history';

/**
 * The billing page body: the current subscription, or the checkout when there
 * is none, and the payment history. Only workspace owners use billing; the
 * backend answers `not_found` to anyone else, shown as a notice. It reads the
 * request, so the page renders it inside `<Suspense>`.
 */
export async function BillingContent() {
	const t = await getT();
	// The page answers 404 without billing; this keeps the types honest.
	if (!billing) return null;
	const overview = await billingForRequest.overview();

	if (!overview.ok) {
		const forbidden = overview.error.code === 'not_found';
		return forbidden ? (
			<Empty className='flex-1'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<LockIcon />
					</EmptyMedia>
					<EmptyTitle>{t('billing.forbidden.title')}</EmptyTitle>
					<EmptyDescription>{t('billing.forbidden.description')}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		) : (
			<p className='p-4 text-sm text-destructive'>{t('billing.loadFailed')}</p>
		);
	}

	const { payments, plans, subscription } = overview.data;

	return (
		<div className='mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 p-4 md:p-8'>
			<div className='flex flex-col gap-1'>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('billing.title')}</h1>
				<p className='text-sm text-muted-foreground'>{t('billing.description')}</p>
			</div>
			{subscription ? (
				<CurrentSubscription plans={plans} subscription={subscription} />
			) : plans.length === 0 ? (
				<Empty className='rounded-xl border border-dashed'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<CreditCardIcon />
						</EmptyMedia>
						<EmptyTitle>{t('billing.noPlans.title')}</EmptyTitle>
						<EmptyDescription>{t('billing.noPlans.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<Checkout plans={plans} publicKey={billing.config.publicKey} />
			)}
			<PaymentHistory payments={payments} />
		</div>
	);
}
