import type { BillingPlan, BillingSubscription } from '@templr/billing';
import { InfoIcon } from 'lucide-react';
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

/** One figure of the subscription: a small monospaced label over its value. */
function Stat({ children, label }: { readonly children: ReactNode; readonly label: string }) {
	return (
		<div className='flex flex-col gap-1.5 p-5'>
			<span className='font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground'>{label}</span>
			<span className='font-mono text-sm tabular-nums'>{children}</span>
		</div>
	);
}

/**
 * The user's subscription: its plan, status, price, next charge and start,
 * with the cancel button. Plan changes are a cancellation plus a new
 * subscription once the paid period ends, without proration; the panel says
 * so. A cancelled subscription is shown until its paid period ends, with that
 * date instead of the next charge.
 */
export async function CurrentSubscription({ plans, subscription }: CurrentSubscriptionProps) {
	const t = await getT();
	const locale = await getLocale();
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
	const none = t('billing.subscription.none');
	const plan = plans.find(candidate => candidate.id === subscription.planId);
	const cancelled = subscription.status === 'cancelled';
	const price =
		subscription.amount !== null && subscription.currency && subscription.frequency && subscription.frequencyType
			? t('billing.perPeriod', {
					amount: formatMoney(locale, subscription.amount, subscription.currency),
					period: periodLabel(t, { frequency: subscription.frequency, frequencyType: subscription.frequencyType }),
				})
			: none;

	return (
		<section className='overflow-hidden rounded-xl border bg-card'>
			<div className='flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4'>
				<div className='flex flex-col gap-1'>
					<span className='font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground'>{t('billing.subscription.title')}</span>
					<h2 className='font-heading text-lg font-medium tracking-tight'>{plan?.name ?? t('billing.subscription.unknownPlan')}</h2>
				</div>
				{cancelled ? null : <CancelSubscriptionButton />}
			</div>
			<div className='grid divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0'>
				<Stat label={t('billing.subscription.status')}>
					<ToneBadge tone={SUBSCRIPTION_TONES[subscription.status]}>{t(`billing.subscriptionStatus.${subscription.status}`)}</ToneBadge>
				</Stat>
				<Stat label={t('billing.subscription.price')}>{price}</Stat>
				{cancelled ? (
					<Stat label={t('billing.subscription.activeUntil')}>{subscription.paidUntil ? dates.format(subscription.paidUntil) : none}</Stat>
				) : (
					<Stat label={t('billing.subscription.nextCharge')}>{subscription.nextPaymentAt ? dates.format(subscription.nextPaymentAt) : none}</Stat>
				)}
				<Stat label={t('billing.subscription.since')}>{dates.format(subscription.createdAt)}</Stat>
			</div>
			<p className='flex items-start gap-2 border-t bg-muted/40 px-5 py-3 text-xs text-muted-foreground'>
				<InfoIcon className='mt-px size-3.5 shrink-0' />
				{t(cancelled ? 'billing.subscription.changePlanAfter' : 'billing.subscription.changePlan')}
			</p>
		</section>
	);
}
