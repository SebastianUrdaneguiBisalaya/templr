/**
 * Formatting of billing values: money, billing periods and the badge tone of
 * each status. Shared by the server components and the checkout.
 *
 * @module
 */

import type { BillingPayment, BillingSubscription } from '@templr/billing';
import type { Translator } from '@templr/i18n';
import type { BadgeTone } from '@/features/dashboard/components/tone-badge';

/** How often a plan charges. */
export interface BillingPeriod {
	readonly frequency: number;
	readonly frequencyType: 'days' | 'months';
}

/**
 * An amount in its currency, e.g. `US$ 10.00`.
 *
 * @param locale - The locale of the page.
 * @param amount - The amount.
 * @param currency - The ISO 4217 code.
 */
export function formatMoney(locale: string, amount: number, currency: string): string {
	return new Intl.NumberFormat(locale, { currency, style: 'currency' }).format(amount);
}

/**
 * The period of a plan, e.g. `month` or `3 months`.
 *
 * @param t - The translator.
 * @param period - The frequency of the plan.
 */
export function periodLabel(t: Translator, { frequency, frequencyType }: BillingPeriod): string {
	return frequencyType === 'days' ? t('billing.frequency.days', { count: frequency }) : t('billing.frequency.months', { count: frequency });
}

/** The badge tone of each subscription status. */
export const SUBSCRIPTION_TONES: Readonly<Record<BillingSubscription['status'], BadgeTone>> = {
	authorized: 'green',
	cancelled: 'gray',
	paused: 'amber',
	pending: 'blue',
};

/** The badge tone of each payment status. */
export const PAYMENT_TONES: Readonly<Record<BillingPayment['status'], BadgeTone>> = {
	approved: 'green',
	authorized: 'blue',
	cancelled: 'gray',
	charged_back: 'red',
	in_mediation: 'amber',
	in_process: 'blue',
	pending: 'blue',
	refunded: 'violet',
	rejected: 'red',
};
