'use client';

import type { Asset } from '@templr/assets';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@templr/ui/components/empty';
import { Spinner } from '@templr/ui/components/spinner';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { listAssetsAction } from '@/lib/assets/actions';

interface AssetPickerDialogProps {
	readonly onOpenChange: (open: boolean) => void;
	/** Called with the picked image's public URL; the dialog closes. */
	readonly onPick: (url: string) => void;
	readonly open: boolean;
	readonly workspaceId: string;
}

type PickerState =
	| { readonly status: 'error' }
	| { readonly status: 'loading' }
	| { readonly items: readonly Asset[]; readonly loadingMore: boolean; readonly nextCursor: string | null; readonly status: 'ready' };

/** Picks an image of the workspace (the Assets page) to insert in the template, a page at a time. */
export function AssetPickerDialog({ onOpenChange, onPick, open, workspaceId }: AssetPickerDialogProps) {
	const { t } = useTranslation();
	const [state, setState] = useState<PickerState>({ status: 'loading' });

	// Loads the first page each time it opens, so new uploads show up.
	useEffect(() => {
		if (!open) return;
		let active = true;
		setState({ status: 'loading' });
		void listAssetsAction(workspaceId).then(page => {
			if (!active) return;
			setState(page.ok ? { items: page.data.items, loadingMore: false, nextCursor: page.data.nextCursor, status: 'ready' } : { status: 'error' });
		});
		return () => {
			active = false;
		};
	}, [open, workspaceId]);

	async function loadMore() {
		if (state.status !== 'ready' || state.nextCursor === null) return;
		const { items, nextCursor } = state;
		setState({ ...state, loadingMore: true });
		const page = await listAssetsAction(workspaceId, nextCursor);
		setState(page.ok ? { items: [...items, ...page.data.items], loadingMore: false, nextCursor: page.data.nextCursor, status: 'ready' } : { status: 'error' });
	}

	function pick(url: string) {
		onOpenChange(false);
		onPick(url);
	}

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent className='sm:max-w-2xl'>
				<DialogHeader>
					<DialogTitle>{t('templates.editor.gallery.title')}</DialogTitle>
					<DialogDescription>{t('templates.editor.gallery.description')}</DialogDescription>
				</DialogHeader>
				{state.status === 'loading' ? (
					<div className='flex h-48 items-center justify-center'>
						<Spinner />
					</div>
				) : state.status === 'error' ? (
					<p className='text-sm text-destructive'>{t('templates.editor.gallery.failed')}</p>
				) : state.items.length === 0 ? (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>{t('assets.empty.title')}</EmptyTitle>
							<EmptyDescription>{t('templates.editor.gallery.empty')}</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : (
					<div className='flex max-h-[60svh] flex-col gap-4 overflow-y-auto'>
						<div className='grid grid-cols-3 gap-3 sm:grid-cols-4'>
							{state.items.map(asset => (
								<button
									aria-label={t('templates.editor.gallery.pick')}
									className='relative aspect-square overflow-hidden rounded-md border bg-muted/40 transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-ring'
									key={asset.id}
									onClick={() => pick(asset.url)}
									type='button'
								>
									<Image alt='' className='object-contain p-2' fill sizes='160px' src={asset.url} unoptimized />
								</button>
							))}
						</div>
						{state.nextCursor !== null && (
							<Button className='self-center' disabled={state.loadingMore} onClick={() => void loadMore()} size='sm' variant='outline'>
								{state.loadingMore && <Spinner />}
								{t('templates.editor.gallery.loadMore')}
							</Button>
						)}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
