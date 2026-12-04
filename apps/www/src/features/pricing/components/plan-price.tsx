'use client';

import { useTranslation } from '@templr/i18n/react';
import { formatPen } from '../format';
import { type BillingPeriod, monthlyPrice, type Plan } from '../plans';
import { useAnimatedNumber } from '../use-animated-number';

interface PlanPriceProps {
	readonly period: BillingPeriod;
	readonly prices: NonNullable<Plan['prices']>;
}

/**
 * The price of a paid plan a month in `period`, counting to the new value when
 * the period changes, and how it is billed.
 */
export function PlanPrice({ period, prices }: PlanPriceProps) {
	const { t } = useTranslation();
	const amount = useAnimatedNumber(monthlyPrice(prices, period));

	return (
		<>
			<div className='mt-4 mb-1 flex items-baseline gap-1.5'>
				<b className='text-[40px] leading-none font-medium tracking-[-0.045em] tabular-nums'>{formatPen(amount)}</b>
				<span className='text-[13px] text-ink-soft'>{t('landing.pricing.perMonth')}</span>
			</div>
			<p className='text-[13px] text-ink-soft'>{period === 'monthly' ? t('landing.pricing.billedMonthly') : t('landing.pricing.billedYearly', { amount: formatPen(prices.yearly) })}</p>
		</>
	);
}
