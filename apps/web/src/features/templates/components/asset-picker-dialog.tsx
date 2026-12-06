'use client';

import type { Asset, AssetFolder } from '@templr/assets';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@templr/ui/components/empty';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Spinner } from '@templr/ui/components/spinner';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { listAssetFoldersAction, listAssetsAction } from '@/lib/assets/actions';

/** The folder filter values that are not folder ids; folder ids are UUIDs, so they cannot clash. */
const ALL = 'all';
const ROOT = 'root';

/** The `folderId` of the image list for a filter value: every image, the root, or one folder. */
function folderOf(filter: string): string | null | undefined {
	if (filter === ALL) return undefined;
	return filter === ROOT ? null : filter;
}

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

/**
 * Picks an image of the workspace (the Assets page) to insert in the
 * template, a page at a time, from every image or from one folder.
 */
export function AssetPickerDialog({ onOpenChange, onPick, open, workspaceId }: AssetPickerDialogProps) {
	const { t } = useTranslation();
	const [state, setState] = useState<PickerState>({ status: 'loading' });
	const [folders, setFolders] = useState<readonly AssetFolder[]>([]);
	const [filter, setFilter] = useState(ALL);

	// Loads the folders each time it opens, so new folders show up; without them, the picker still lists every image.
	useEffect(() => {
		if (!open) return;
		let active = true;
		void listAssetFoldersAction(workspaceId).then(listed => {
			if (active && listed.ok) setFolders(listed.data);
		});
		return () => {
			active = false;
		};
	}, [open, workspaceId]);

	// Loads the first page each time it opens or the folder changes, so new uploads show up.
	useEffect(() => {
		if (!open) return;
		let active = true;
		setState({ status: 'loading' });
		void listAssetsAction(workspaceId, undefined, folderOf(filter)).then(page => {
			if (!active) return;
			setState(page.ok ? { items: page.data.items, loadingMore: false, nextCursor: page.data.nextCursor, status: 'ready' } : { status: 'error' });
		});
		return () => {
			active = false;
		};
	}, [filter, open, workspaceId]);

	const filters = [
		{ label: t('templates.editor.gallery.allImages'), value: ALL },
		{ label: t('assets.move.root'), value: ROOT },
		...folders.map(folder => ({ label: folder.name, value: folder.id })),
	];

	async function loadMore() {
		if (state.status !== 'ready' || state.nextCursor === null) return;
		const { items, nextCursor } = state;
		setState({ ...state, loadingMore: true });
		const page = await listAssetsAction(workspaceId, nextCursor, folderOf(filter));
		setState(page.ok ? { items: [...items, ...page.data.items], loadingMore: false, nextCursor: page.data.nextCursor, status: 'ready' } : { status: 'error' });
	}

	function pick(url: string) {
		onOpenChange(false);
		onPick(url);
	}

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent className='flex h-[min(34rem,85svh)] flex-col sm:max-w-2xl'>
				<DialogHeader>
					<DialogTitle>{t('templates.editor.gallery.title')}</DialogTitle>
					<DialogDescription>{t('templates.editor.gallery.description')}</DialogDescription>
				</DialogHeader>
				{folders.length > 0 && (
					<Select
						items={filters}
						onValueChange={value => {
							if (typeof value === 'string') setFilter(value);
						}}
						value={filter}
					>
						<SelectTrigger aria-label={t('templates.editor.gallery.folder')} className='w-56'>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{filters.map(item => (
								<SelectItem key={item.value} value={item.value}>
									{item.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
				{state.status === 'loading' ? (
					<div className='flex min-h-0 flex-1 items-center justify-center'>
						<Spinner />
					</div>
				) : state.status === 'error' ? (
					<p className='min-h-0 flex-1 text-sm text-destructive'>{t('templates.editor.gallery.failed')}</p>
				) : state.items.length === 0 ? (
					<Empty className='min-h-0 flex-1'>
						<EmptyHeader>
							<EmptyTitle>{t('assets.empty.title')}</EmptyTitle>
							<EmptyDescription>{t('templates.editor.gallery.empty')}</EmptyDescription>
						</EmptyHeader>
					</Empty>
				) : (
					<div className='flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto'>
						<div className='grid grid-cols-4 gap-2 sm:grid-cols-6'>
							{state.items.map(asset => (
								<button
									aria-label={t('templates.editor.gallery.pick')}
									className='relative aspect-square overflow-hidden rounded-md border bg-muted/40 transition-colors hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-ring'
									key={asset.id}
									onClick={() => pick(asset.url)}
									type='button'
								>
									<Image alt={asset.description ?? ''} className='object-contain p-2' fill sizes='96px' src={asset.url} unoptimized />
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
