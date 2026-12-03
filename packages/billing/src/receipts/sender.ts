/**
 * Sends receipt emails through `@templr/mailing`, rendered from the
 * `billing.receipt` platform template; while none is stored, the plain-text
 * receipt is sent instead.
 *
 * @module
 */

import { logger } from '@templr/logging';
import type { Mailer, MailingResult } from '@templr/mailing';
import type { PlatformTemplates } from '@templr/platform-templates';
import { BillingError, failure, success } from '../errors';
import type { SendReceipt } from './outbox';
import { receiptFallback } from './variables';

const log = logger.child({ module: 'billing-receipts' });

/** What the receipt sender depends on. */
export interface ReceiptSenderDeps {
	/** Returns the mailer, or why it could not be created. */
	readonly mailer: () => MailingResult<Mailer>;
	/** The platform templates the receipt is rendered from. */
	readonly templates: Pick<PlatformTemplates, 'render'>;
}

/**
 * Creates the {@link SendReceipt} that emails receipts.
 *
 * @param deps - The mailer and the platform templates.
 */
export function mailReceipts(deps: ReceiptSenderDeps): SendReceipt {
	return async ({ recipient, variables }) => {
		const mailer = deps.mailer();
		if (!mailer.ok) return failure(new BillingError('mailing_error', 'The mailer is not configured.', { cause: mailer.error, issues: mailer.error.issues }));

		const rendered = await deps.templates.render('billing.receipt', variables);
		if (!rendered.ok && rendered.error.code !== 'not_found') {
			log.error({ code: rendered.error.code, issues: rendered.error.issues }, 'Failed to render the receipt template; sending plain text');
		}
		const email = rendered.ok ? rendered.data : receiptFallback(variables);

		const sent = await mailer.data.send({ ...email, to: recipient });
		return sent.ok ? success(null) : failure(new BillingError('mailing_error', 'The receipt could not be sent.', { cause: sent.error, issues: sent.error.issues }));
	};
}
