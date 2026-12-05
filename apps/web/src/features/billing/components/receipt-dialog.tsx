'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Spinner } from '@templr/ui/components/spinner';
import { DownloadIcon } from 'lucide-react';
import { useQueryState } from 'nuqs';
import { useEffect, useRef, useState } from 'react';
import { paymentReceiptAction } from '@/lib/billing/actions';
import { RECEIPT_PARAM, receiptParam } from '../search-params';

/** The receipt loaded for a payment: its HTML, or that it could not be loaded. */
type LoadedReceipt = { readonly html: string; readonly paymentId: string } | { readonly failed: true; readonly paymentId: string };

/**
 * The receipt of the payment set in the URL (`?receipt=<paymentId>`), rendered
 * from the `billing.receipt` platform template in a large dialog. Downloading
 * opens the browser's print dialog, where the user saves it as PDF.
 */
export function ReceiptDialog() {
	const { t } = useTranslation();
	const [paymentId, setPaymentId] = useQueryState(RECEIPT_PARAM, receiptParam);
	const [loaded, setLoaded] = useState<LoadedReceipt | null>(null);
	const frame = useRef<HTMLIFrameElement>(null);

	useEffect(() => {
		if (!paymentId) return;
		let active = true;
		void paymentReceiptAction(paymentId).then(result => {
			if (active) setLoaded(result.ok ? { html: result.data.html, paymentId } : { failed: true, paymentId });
		});
		return () => {
			active = false;
		};
	}, [paymentId]);

	// A receipt loaded for another payment is not shown while the current one loads.
	const current = loaded?.paymentId === paymentId ? loaded : null;
	const html = current && 'html' in current ? current.html : null;

	return (
		<Dialog
			onOpenChange={open => {
				if (!open) void setPaymentId(null);
			}}
			open={paymentId !== null}
		>
			<DialogContent className='flex h-[min(88vh,56rem)] flex-col gap-4 sm:max-w-3xl'>
				<div className='flex items-start justify-between gap-4 pr-10'>
					<DialogHeader>
						<DialogTitle>{t('billing.paymentReceipt.title')}</DialogTitle>
						<DialogDescription>{t('billing.paymentReceipt.description')}</DialogDescription>
					</DialogHeader>
					<Button disabled={html === null} onClick={() => frame.current?.contentWindow?.print()} size='sm' variant='outline'>
						<DownloadIcon data-icon='inline-start' />
						{t('billing.paymentReceipt.download')}
					</Button>
				</div>
				<div className='relative min-h-0 flex-1 overflow-hidden rounded-lg border bg-white'>
					{html !== null ? (
						// Same origin so the dialog can print it; no `allow-scripts`, so nothing in the template runs.
						<iframe className='size-full' ref={frame} sandbox='allow-same-origin allow-modals' srcDoc={html} title={t('billing.paymentReceipt.title')} />
					) : (
						<div className='flex size-full items-center justify-center text-muted-foreground'>
							{current ? <p className='text-sm'>{t('billing.paymentReceipt.failed')}</p> : <Spinner />}
						</div>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}
