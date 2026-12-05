import type { BillingPlan, BillingSubscription } from '@templr/billing';
import type { ReactNode } from 'react';
import { ToneBadge } from '@/features/dashboard/components/tone-badge';
import { getLocale, getT } from '@/lib/i18n';
import { formatMoney, periodLabel, SUBSCRIPTION_TONES } from '../format';
import { CancelSubscriptionButton } from './cancel-subscription-button';

interface CurrentSubscriptionProps {
	/** The plans offered, to name the subscription's plan. */
	readonly plans: readonly BillingPlan[];
	readonly subscription: BillingSubscription;
}

/** One date of the subscription: a small muted label over its value. */
function Figure({ children, label }: { readonly children: ReactNode; readonly label: string }) {
	return (
		<div className='flex flex-col gap-1'>
			<dt className='text-xs text-muted-foreground'>{label}</dt>
			<dd className='font-mono text-[13px] tabular-nums'>{children}</dd>
		</div>
	);
}

/**
 * The user's subscription: its plan and status, price, next charge and start,
 * with the cancel button. Plan changes are a cancellation plus a new
 * subscription once the paid period ends, without proration; a note says so.
 * A cancelled subscription is shown until its paid period ends, with that
 * date instead of the next charge.
 */
export async function CurrentSubscription({ plans, subscription }: CurrentSubscriptionProps) {
	const t = await getT();
	const locale = await getLocale();
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
	const none = t('billing.subscription.none');
	const plan = plans.find(candidate => candidate.id === subscription.planId);
	const cancelled = subscription.status === 'cancelled';
	const { amount, currency, frequency, frequencyType } = subscription;

	return (
		<div className='flex flex-col gap-6'>
			<div className='flex flex-wrap items-end justify-between gap-4'>
				<div className='flex flex-col gap-2'>
					<div className='flex flex-wrap items-center gap-2.5'>
						<span className='font-heading text-[28px] leading-none font-medium tracking-tight'>{plan?.name ?? t('billing.subscription.unknownPlan')}</span>
						<ToneBadge tone={SUBSCRIPTION_TONES[subscription.status]}>{t(`billing.subscriptionStatus.${subscription.status}`)}</ToneBadge>
					</div>
					<span className='font-mono text-sm tabular-nums'>
						{amount !== null && currency && frequency && frequencyType ? (
							<>
								{formatMoney(locale, amount, currency)} <span className='text-muted-foreground'>/ {periodLabel(t, { frequency, frequencyType })}</span>
							</>
						) : (
							none
						)}
					</span>
				</div>
				{cancelled ? null : <CancelSubscriptionButton />}
			</div>
			<dl className='grid max-w-md grid-cols-2 gap-4'>
				{cancelled ? (
					<Figure label={t('billing.subscription.activeUntil')}>{subscription.paidUntil ? dates.format(subscription.paidUntil) : none}</Figure>
				) : (
					<Figure label={t('billing.subscription.nextCharge')}>{subscription.nextPaymentAt ? dates.format(subscription.nextPaymentAt) : none}</Figure>
				)}
				<Figure label={t('billing.subscription.since')}>{dates.format(subscription.createdAt)}</Figure>
			</dl>
			<p className='max-w-xl text-[13px] leading-relaxed text-muted-foreground'>{t(cancelled ? 'billing.subscription.changePlanAfter' : 'billing.subscription.changePlan')}</p>
		</div>
	);
}
