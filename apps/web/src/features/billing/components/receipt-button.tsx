'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { ReceiptTextIcon } from 'lucide-react';
import { useQueryState } from 'nuqs';
import { RECEIPT_PARAM, receiptParam } from '../search-params';

interface ReceiptButtonProps {
	/** The id of the payment whose receipt is opened. */
	readonly paymentId: string;
}

/** Opens the receipt dialog of a payment by setting it in the URL. */
export function ReceiptButton({ paymentId }: ReceiptButtonProps) {
	const { t } = useTranslation();
	const [, setReceipt] = useQueryState(RECEIPT_PARAM, receiptParam);

	return (
		<Button aria-label={t('billing.paymentReceipt.open')} onClick={() => void setReceipt(paymentId)} size='icon-sm' title={t('billing.paymentReceipt.open')} variant='ghost'>
			<ReceiptTextIcon />
		</Button>
	);
}
