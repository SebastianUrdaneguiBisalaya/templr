'use client';

import type { BillingPlan } from '@templr/billing';
import { useLocale, useTranslation } from '@templr/i18n/react';
import { formatMoney, periodLabel } from '../format';

interface ReceiptPreviewProps {
	/** The card brand detected from the card number, e.g. `Visa`. */
	readonly cardBrand: string | null;
	readonly cardholderName: string;
	/** The document type name and number, e.g. `DNI 12345678`. */
	readonly document: string;
	readonly payerEmail: string;
	/** The chosen plan, if any. */
	readonly plan: BillingPlan | undefined;
}

/** One line of the receipt: a muted label and a monospaced value. */
function Line({ label, value }: { readonly label: string; readonly value: string }) {
	return (
		<div className='flex items-baseline justify-between gap-4 text-sm'>
			<dt className='shrink-0 text-muted-foreground'>{label}</dt>
			<dd className='min-w-0 truncate text-right font-mono text-xs'>{value}</dd>
		</div>
	);
}

/**
 * A live preview of the payment receipt: the plan, its price and period and
 * the payer, updated as the checkout form is filled. Nothing here is charged.
 */
export function ReceiptPreview({ cardBrand, cardholderName, document, payerEmail, plan }: ReceiptPreviewProps) {
	const { t } = useTranslation();
	const locale = useLocale();
	const empty = t('billing.receipt.empty');
	const amount = plan ? formatMoney(locale, plan.amount, plan.currency) : empty;
	const period = plan ? periodLabel(t, plan) : '';

	return (
		<aside aria-label={t('billing.receipt.title')} className='overflow-hidden rounded-xl border bg-card'>
			<div className='flex items-center justify-between border-b px-5 py-3'>
				<span className='font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground'>{t('billing.receipt.title')}</span>
				<span className='flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground'>
					<span aria-hidden className='size-1.5 animate-pulse rounded-full bg-emerald-500' />
					{t('billing.receipt.preview')}
				</span>
			</div>
			<div className='flex flex-col gap-5 p-5'>
				<div className='flex flex-col gap-1'>
					<span className='text-xs text-muted-foreground'>{t('billing.receipt.plan')}</span>
					<span className='font-heading text-lg font-medium tracking-tight'>{plan?.name ?? empty}</span>
					{plan?.description ? <p className='text-sm text-muted-foreground'>{plan.description}</p> : null}
				</div>
				<dl className='flex flex-col gap-2.5'>
					<Line label={t('billing.receipt.billed')} value={plan ? t('billing.receipt.every', { period }) : empty} />
					<Line label={t('billing.receipt.payer')} value={payerEmail.trim() || empty} />
					<Line label={t('billing.checkout.cardholderName')} value={cardholderName.trim() || empty} />
					<Line label={t('billing.receipt.document')} value={document.trim() || empty} />
					<Line label={t('billing.receipt.card')} value={cardBrand ?? empty} />
				</dl>
				<dl className='flex flex-col gap-2.5 border-t border-dashed pt-4'>
					<Line label={t('billing.receipt.subtotal')} value={amount} />
					<div className='flex items-baseline justify-between gap-4'>
						<dt className='text-sm font-medium'>{t('billing.receipt.total')}</dt>
						<dd className='font-mono text-2xl font-medium tracking-tight tabular-nums'>{amount}</dd>
					</div>
				</dl>
			</div>
			{plan ? <p className='border-t bg-muted/40 px-5 py-3 text-xs text-muted-foreground'>{t('billing.receipt.renews', { period })}</p> : null}
		</aside>
	);
}
