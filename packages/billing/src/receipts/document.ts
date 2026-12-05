/**
 * The receipt of a payment as a page the user can view and print: the same
 * `billing.receipt` platform template the receipt email is rendered from,
 * filled with the values stored when the payment was approved. While no
 * template is stored, the plain-text receipt is shown instead.
 *
 * @module
 */

import { logger } from '@templr/logging';
import type { PlatformTemplates } from '@templr/platform-templates';
import { attempt, BillingError, type BillingResult, failure, success } from '../errors';
import type { BillingReceiptRow } from './outbox';
import { type ReceiptVariables, receiptFallback, receiptVariablesSchema } from './variables';

const log = logger.child({ module: 'billing-receipts' });

/** A receipt rendered as an HTML document. */
export interface ReceiptDocument {
	/** The full HTML document of the receipt. */
	readonly html: string;
}

/** Where the receipts of the payments are read from. */
export interface ReceiptDocumentRepository {
	/** The receipt of the user's payment with this id, or `undefined` when it has none or the payment is not the user's. */
	readonly findForPayment: (userId: string, paymentId: string) => Promise<BillingReceiptRow | undefined>;
}

/** What the receipt documents depend on. */
export interface ReceiptDocumentsDeps {
	readonly repository: ReceiptDocumentRepository;
	/** The platform templates the receipt is rendered from. */
	readonly templates: Pick<PlatformTemplates, 'render'>;
}

/** The receipt documents. */
export interface ReceiptDocuments {
	/** The receipt of the user's payment; `not_found` when it has none or the payment is not the user's. */
	readonly forPayment: (userId: string, paymentId: string) => Promise<BillingResult<ReceiptDocument>>;
}

/**
 * Creates the receipt documents.
 *
 * @param deps - The stored receipts and the platform templates.
 */
export function receiptDocuments(deps: ReceiptDocumentsDeps): ReceiptDocuments {
	return {
		async forPayment(userId, paymentId) {
			const found = await attempt('Could not read the receipt.', () => deps.repository.findForPayment(userId, paymentId));
			if (!found.ok) return found;
			if (!found.data) return failure(new BillingError('not_found', 'The payment has no receipt.'));

			const variables = receiptVariablesSchema.safeParse(found.data.variables);
			if (!variables.success) return failure(new BillingError('not_found', 'The stored receipt is invalid.'));

			const rendered = await deps.templates.render('billing.receipt', variables.data);
			if (rendered.ok) return success({ html: rendered.data.html });
			if (rendered.error.code !== 'not_found') {
				log.error({ code: rendered.error.code, issues: rendered.error.issues }, 'Failed to render the receipt template; showing plain text');
			}
			return success({ html: receiptFallbackHtml(variables.data) });
		},
	};
}

/**
 * The plain-text receipt ({@link receiptFallback}) as an HTML document, shown
 * while no `billing.receipt` platform template is stored.
 *
 * @param variables - The values of the receipt.
 */
export function receiptFallbackHtml(variables: ReceiptVariables): string {
	const { subject, text } = receiptFallback(variables);
	return [
		'<!DOCTYPE html>',
		'<html>',
		'<head>',
		'<meta charset="utf-8">',
		`<title>${escapeHtml(subject)}</title>`,
		'</head>',
		'<body style="margin:0;padding:32px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;line-height:1.6;color:#111">',
		`<pre style="margin:0;white-space:pre-wrap">${escapeHtml(text)}</pre>`,
		'</body>',
		'</html>',
	].join('');
}

const HTML_ESCAPES: Readonly<Record<string, string>> = { '"': '&quot;', '&': '&amp;', "'": '&#39;', '<': '&lt;', '>': '&gt;' };

function escapeHtml(value: string): string {
	return value.replace(/["&'<>]/g, character => HTML_ESCAPES[character] ?? character);
}
