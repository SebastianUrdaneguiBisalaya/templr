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

/** The user's payments: date, amount (and refunds), status and card. */
export async function PaymentHistory({ payments }: PaymentHistoryProps) {
	const t = await getT();
	const locale = await getLocale();
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

	return (
		<section className='flex flex-col gap-3'>
			<h2 className='text-sm font-medium'>{t('billing.payments.title')}</h2>
			{payments.length === 0 ? (
				<p className='rounded-xl border border-dashed px-5 py-8 text-center text-sm text-muted-foreground'>{t('billing.payments.empty')}</p>
			) : (
				<div className='overflow-hidden rounded-xl border'>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>{t('billing.payments.date')}</TableHead>
								<TableHead>{t('billing.payments.amount')}</TableHead>
								<TableHead>{t('billing.payments.status')}</TableHead>
								<TableHead>{t('billing.payments.card')}</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{payments.map(payment => (
								<TableRow key={payment.id}>
									<TableCell className='font-mono text-xs tabular-nums'>{dates.format(payment.paidAt ?? payment.createdAt)}</TableCell>
									<TableCell className='font-mono text-xs tabular-nums'>
										{formatMoney(locale, payment.amount, payment.currency)}
										{payment.amountRefunded > 0 && (
											<span className='ml-2 text-muted-foreground'>
												{t('billing.payments.refunded', { amount: formatMoney(locale, payment.amountRefunded, payment.currency) })}
											</span>
										)}
									</TableCell>
									<TableCell>
										<ToneBadge tone={PAYMENT_TONES[payment.status]}>{t(`billing.paymentStatus.${payment.status}`)}</ToneBadge>
									</TableCell>
									<TableCell className='font-mono text-xs'>
										{[payment.paymentMethodId ? brandName(payment.paymentMethodId) : null, payment.cardLastFourDigits ? `•••• ${payment.cardLastFourDigits}` : null]
											.filter(Boolean)
											.join(' ') || '—'}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
			)}
		</section>
	);
}
