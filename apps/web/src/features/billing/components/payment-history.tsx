import type { BillingPayment } from '@templr/billing';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { ToneBadge } from '@/features/dashboard/components/tone-badge';
import { getLocale, getT } from '@/lib/i18n';
import { formatMoney, PAYMENT_TONES } from '../format';

interface PaymentHistoryProps {
	/** The latest payments, newest first. */
	readonly payments: readonly BillingPayment[];
}

/** `visa` → `Visa`. */
function brandName(paymentMethodId: string): string {
	return paymentMethodId.charAt(0).toUpperCase() + paymentMethodId.slice(1);
}

/** The user's payments: date, card, status and amount (and refunds), without a box around the table. Without payments the table is shown without rows. */
export async function PaymentHistory({ payments }: PaymentHistoryProps) {
	const t = await getT();
	const locale = await getLocale();
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

	return (
		<Table className='text-[13px]'>
			<TableHeader>
				<TableRow className='hover:bg-transparent'>
					<TableHead className='px-0 text-xs text-muted-foreground'>{t('billing.payments.date')}</TableHead>
					<TableHead className='px-0 text-xs text-muted-foreground'>{t('billing.payments.card')}</TableHead>
					<TableHead className='px-0 text-xs text-muted-foreground'>{t('billing.payments.status')}</TableHead>
					<TableHead className='px-0 text-right text-xs text-muted-foreground'>{t('billing.payments.amount')}</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{payments.map(payment => (
					<TableRow className='border-border/60' key={payment.id}>
						<TableCell className='px-0 py-3 font-mono tabular-nums'>{dates.format(payment.paidAt ?? payment.createdAt)}</TableCell>
						<TableCell className='px-0 py-3 font-mono text-muted-foreground'>
							{[payment.paymentMethodId ? brandName(payment.paymentMethodId) : null, payment.cardLastFourDigits ? `•••• ${payment.cardLastFourDigits}` : null]
								.filter(Boolean)
								.join(' ') || '—'}
						</TableCell>
						<TableCell className='px-0 py-3'>
							<ToneBadge tone={PAYMENT_TONES[payment.status]}>{t(`billing.paymentStatus.${payment.status}`)}</ToneBadge>
						</TableCell>
						<TableCell className='px-0 py-3 text-right font-mono tabular-nums'>
							{payment.amountRefunded > 0 && (
								<span className='mr-2 text-muted-foreground'>{t('billing.payments.refunded', { amount: formatMoney(locale, payment.amountRefunded, payment.currency) })}</span>
							)}
							{formatMoney(locale, payment.amount, payment.currency)}
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}
