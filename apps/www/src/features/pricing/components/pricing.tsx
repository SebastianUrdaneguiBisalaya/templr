'use client';

import { useLocale, useTranslation } from '@templr/i18n/react';
import { useState } from 'react';
import { ButtonLink } from '@/components/button-link';
import { SegmentedControl } from '@/components/segmented-control';
import { docsUrl, SELF_HOSTING_DOCS_PATH, SIGN_UP_URL } from '@/lib/site';
import { formatNumber } from '../format';
import { type BillingPeriod, PLANS, type Plan, type PlanPrices, QUOTA_ROWS, type QuotaValue, yearlyDiscount } from '../plans';
import { PlanPrice } from './plan-price';

/** The prices the yearly discount of the switch is computed from: the featured plan's. */
const FEATURED_PRICES: PlanPrices | null = PLANS.find(plan => plan.highlighted)?.prices ?? null;

/**
 * The body of the pricing section: the title with the monthly / yearly switch,
 * the table of plans and quotas, and the billing note.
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
		return plan.cta === 'selfHostingDocs' ? docsUrl(locale, SELF_HOSTING_DOCS_PATH) : SIGN_UP_URL;
	}

	return (
		<>
			<div className='mb-12 grid items-end gap-10 md:grid-cols-2'>
				<h2 className='text-[clamp(34px,4.6vw,56px)] leading-[1.02] font-medium tracking-[-0.04em]'>{t('landing.pricing.title')}</h2>
				<div className='md:justify-self-end'>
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
				</div>
			</div>

			<div className='overflow-x-auto rounded-[22px] border border-line-strong'>
				<table className='w-full min-w-[720px] border-collapse text-left text-sm'>
					<thead>
						<tr>
							<th scope='col' className='w-[28%] border-b border-line-strong p-6 align-top font-normal'>
								<span className='font-mono text-xs uppercase tracking-[0.04em] text-muted'>{t('landing.pricing.plan')}</span>
							</th>
							{PLANS.map(plan => (
								<th key={plan.id} scope='col' className={`border-b border-l border-line-strong px-6 pt-7 pb-6 align-top font-normal ${plan.highlighted ? 'bg-butter' : ''}`}>
									<h3 className='text-[15px] font-medium'>{t(`landing.pricing.plans.${plan.id}.name`)}</h3>
									{plan.prices ? (
										<PlanPrice period={period} prices={plan.prices} />
									) : (
										<>
											<div className='mt-4 mb-1 text-[40px] leading-none font-medium tracking-[-0.045em]'>{t('landing.pricing.free')}</div>
											<p className='text-[13px] text-ink-soft'>{t('landing.pricing.plans.selfHosted.description')}</p>
										</>
									)}
									<div className='mt-5'>
										<ButtonLink href={ctaHref(plan)} size='sm' fullWidth variant={plan.highlighted ? 'primary' : 'ghost'}>
											{t(`landing.pricing.plans.${plan.id}.cta`)}
										</ButtonLink>
									</div>
								</th>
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

			<p className='mt-[18px] text-center font-mono text-[11.5px] text-muted'>{t('landing.pricing.note')}</p>
		</>
	);
}
