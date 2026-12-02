'use client';

import type { ComponentSummary } from '@templr/components';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@templr/ui/components/empty';
import { Spinner } from '@templr/ui/components/spinner';
import { BlocksIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listComponentsAction } from '@/lib/components/actions';

interface ComponentPickerDialogProps {
	readonly onOpenChange: (open: boolean) => void;
	/** Called with the picked component's id; the dialog closes. */
	readonly onPick: (componentId: string) => void;
	readonly open: boolean;
	readonly workspaceId: string;
}

type PickerState =
	| { readonly status: 'error' }
	| { readonly status: 'loading' }
	| { readonly items: readonly ComponentSummary[]; readonly loadingMore: boolean; readonly nextCursor: string | null; readonly status: 'ready' };

/** Picks a component of the workspace (the Components page) to insert in the template, a page at a time. */
export function ComponentPickerDialog({ onOpenChange, onPick, open, workspaceId }: ComponentPickerDialogProps) {
	const { t } = useTranslation();
	const [state, setState] = useState<PickerState>({ status: 'loading' });

	// Loads the first page each time it opens, so new components show up.
	useEffect(() => {
		if (!open) return;
		let active = true;
		setState({ status: 'loading' });
		void listComponentsAction(workspaceId).then(page => {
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
		const page = await listComponentsAction(workspaceId, nextCursor);
		setState(page.ok ? { items: [...items, ...page.data.items], loadingMore: false, nextCursor: page.data.nextCursor, status: 'ready' } : { status: 'error' });
	}

	function pick(componentId: string) {
		onOpenChange(false);
		onPick(componentId);
	}

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{t('templates.editor.componentPicker.title')}</DialogTitle>
					<DialogDescription>{t('templates.editor.componentPicker.description')}</DialogDescription>
				</DialogHeader>
				{state.status === 'loading' ? (
					<div className='flex h-32 items-center justify-center'>
						<Spinner />
					</div>
				) : state.status === 'error' ? (
					<p className='text-sm text-destructive'>{t('templates.editor.componentPicker.failed')}</p>
				) : state.items.length === 0 ? (
					<Empty>
						<EmptyHeader>
							<EmptyTitle>{t('components.empty.title')}</EmptyTitle>
							<EmptyDescription>{t('templates.editor.componentPicker.empty')}</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : (
					<div className='flex max-h-[60svh] flex-col gap-2 overflow-y-auto'>
						{state.items.map(component => (
							<Button className='justify-start' key={component.id} onClick={() => pick(component.id)} variant='ghost'>
								<BlocksIcon />
								{component.name}
							</Button>
						))}
						{state.nextCursor !== null && (
							<Button className='self-center' disabled={state.loadingMore} onClick={() => void loadMore()} size='sm' variant='outline'>
								{state.loadingMore && <Spinner />}
								{t('templates.editor.componentPicker.loadMore')}
							</Button>
						)}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
