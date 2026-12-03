/**
 * Zod schema of the checkout form, built with the `t` function so the
 * validation messages are translated. The card number, expiration and
 * security code are not part of it: they live in Mercado Pago's secure
 * fields and never reach the form.
 *
 * @module
 */

import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/**
 * The checkout form schema.
 *
 * @param t - The translator of the page.
 */
export function checkoutSchema(t: Translator) {
	return z.object({
		cardholderName: z.string().trim().min(1, t('billing.checkout.errors.name')).max(100),
		documentNumber: z.string().trim().min(1, t('billing.checkout.errors.documentNumber')).max(32),
		documentType: z.string().min(1, t('billing.checkout.errors.documentType')),
		payerEmail: z.email(t('billing.checkout.errors.email')),
		planId: z.uuid(),
	});
}

/** The values of the checkout form. */
export type CheckoutValues = z.infer<ReturnType<typeof checkoutSchema>>;
