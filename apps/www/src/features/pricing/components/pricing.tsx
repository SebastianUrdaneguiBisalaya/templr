'use client';

import { useLocale, useTranslation } from '@templr/i18n/react';
import { useState } from 'react';
import { ButtonLink } from '@/components/button-link';
import { SectionHeading } from '@/components/section-heading';
import { SegmentedControl } from '@/components/segmented-control';
import { docsUrl, SELF_HOSTING_DOCS_PATH, SIGN_UP_URL, WAITLIST_PATH } from '@/lib/site';
import { formatNumber } from '../format';
import { type BillingPeriod, PLANS, type Plan, type PlanPrices, QUOTA_ROWS, type QuotaValue, yearlyDiscount } from '../plans';
import { PlanPrice } from './plan-price';

/** The prices the yearly discount of the switch is computed from: the featured plan's. */
const FEATURED_PRICES: PlanPrices | null = PLANS.find(plan => plan.highlighted)?.prices ?? null;

/**
 * The body of the pricing section: the title with the monthly / yearly switch,
 * and the table of plans and quotas.
 */
export function Pricing() {
	const { t } = useTranslation();
	const locale = useLocale();
	const [period, setPeriod] = useState<BillingPeriod>('monthly');

	function quotaText(value: QuotaValue): string {
		switch (value.kind) {
			case 'count':
				return formatNumber(value.value);
			case 'perMinute':
			case 'gigabytes':
			case 'days':
				return t(`landing.pricing.values.${value.kind}`, { value: formatNumber(value.value) });
			default:
				return t(`landing.pricing.values.${value.kind}`);
		}
	}

	function ctaHref(plan: Plan): string {
		return plan.cta === 'selfHostingDocs' ? docsUrl(locale, SELF_HOSTING_DOCS_PATH) : (SIGN_UP_URL ?? WAITLIST_PATH);
	}

	/** A paid plan while there is no app to buy it in. */
	function comingSoon(plan: Plan): boolean {
		return plan.cta === 'signUp' && !SIGN_UP_URL;
	}

	return (
		<>
			<SectionHeading
				title={t('landing.pricing.title')}
				aside={
					<SegmentedControl
						label={t('landing.pricing.billingPeriod')}
						value={period}
						onChange={setPeriod}
						options={[
							{ value: 'monthly', label: t('landing.pricing.monthly') },
							{
								value: 'yearly',
								label: (
									<>
										{t('landing.pricing.yearly')}
										{FEATURED_PRICES && <small className='ml-1 font-mono text-[10.5px] opacity-80'>−{yearlyDiscount(FEATURED_PRICES)}%</small>}
									</>
								),
							},
						]}
					/>
				}
			/>

			<div className='overflow-x-auto rounded-[22px] border border-line-strong'>
				{/* Fixed layout: the columns keep their width when the prices and billing notes change with the period. */}
				<table className='w-full min-w-[880px] table-fixed border-collapse text-left text-sm xl:min-w-[1120px]'>
					<thead>
						<tr>
							<th scope='col' rowSpan={2} className='border-b border-line-strong p-6 align-top font-normal'>
								<span className='font-mono text-xs uppercase tracking-[0.04em] text-muted'>{t('landing.pricing.plan')}</span>
							</th>
							{PLANS.map(plan => (
								<th key={plan.id} scope='col' className={`w-[220px] border-l border-line-strong px-6 pt-7 align-top font-normal xl:w-[300px] ${plan.highlighted ? 'bg-butter' : ''}`}>
									<h3 className='flex items-center justify-between gap-2 text-[15px] font-medium'>
										{t(`landing.pricing.plans.${plan.id}.name`)}
										{comingSoon(plan) && <span className='rounded-full border border-ink/20 px-2 py-0.5 font-mono text-[10.5px] uppercase'>{t('landing.waitlist.soon')}</span>}
									</h3>
									{plan.prices ? (
										<PlanPrice period={period} prices={plan.prices} />
									) : (
										<>
											<div className='mt-4 mb-1 text-[40px] leading-none font-medium tracking-[-0.045em]'>{t('landing.pricing.free')}</div>
											<p className='text-[13px] text-ink-soft'>{t('landing.pricing.plans.selfHosted.description')}</p>
										</>
									)}
								</th>
							))}
						</tr>
						{/* The buttons have their own row, so they line up however many lines the texts above take. */}
						<tr>
							{PLANS.map(plan => (
								<td key={plan.id} className={`border-b border-l border-line-strong px-6 pt-5 pb-6 ${plan.highlighted ? 'bg-butter' : ''}`}>
									<ButtonLink href={ctaHref(plan)} size='sm' fullWidth variant={plan.highlighted ? 'primary' : 'ghost'} track={`pricing_${plan.id}`}>
										{comingSoon(plan) ? t('landing.waitlist.cta') : t(`landing.pricing.plans.${plan.id}.cta`)}
									</ButtonLink>
								</td>
							))}
						</tr>
					</thead>
					<tbody>
						{QUOTA_ROWS.map(row => (
							<tr key={row.key} className='border-b border-line last:border-b-0'>
								<th scope='row' className='px-6 py-3.5 font-mono text-xs font-normal text-muted'>
									{t(`landing.pricing.quotas.${row.key}`)}
								</th>
								{PLANS.map(plan => (
									<td key={plan.id} className={`border-l border-line-strong px-6 py-3.5 ${plan.highlighted ? 'bg-butter' : ''}`}>
										{row.values[plan.id].map(quotaText).join(' · ')}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</>
	);
}
