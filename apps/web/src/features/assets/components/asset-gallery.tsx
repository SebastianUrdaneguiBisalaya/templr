import type { ActionResult } from '@templr/api';
import type { AssetPage } from '@templr/assets';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@templr/ui/components/pagination';
import { ImageIcon } from 'lucide-react';
import { getLocale, getT } from '@/lib/i18n';
import { assetsListPath } from '../paths';
import { AssetCard } from './asset-card';

interface AssetGalleryProps {
	/** The cursor of the page shown; none on the first page. */
	readonly cursor: string | null;
	/** What shows when there are no images. */
	readonly empty: { readonly description: string; readonly title: string };
	/** The folder shown; `null` for the root of the gallery. */
	readonly folderId: string | null;
	/** The page of images, or why it could not be read. */
	readonly page: ActionResult<AssetPage>;
	readonly workspaceId: string;
}

/** A page of images (of the root or of a folder) with its total and pagination. */
export async function AssetGallery({ cursor, empty, folderId, page, workspaceId }: AssetGalleryProps) {
	const t = await getT();
	const locale = await getLocale();
	if (!page.ok) return <p className='text-sm text-destructive'>{t('assets.loadFailed')}</p>;
	if (page.data.items.length === 0) {
		return (
			<Empty className='flex-1'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<ImageIcon />
					</EmptyMedia>
					<EmptyTitle>{empty.title}</EmptyTitle>
					<EmptyDescription>{empty.description}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}

	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
	const sizes = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, style: 'unit', unit: 'kilobyte' });
	return (
		<>
			<ul className='grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'>
				{page.data.items.map(asset => (
					<li key={asset.id}>
						<AssetCard
							assetId={asset.id}
							description={asset.description}
							details={`${sizes.format(asset.sizeBytes / 1024)} · ${dates.format(asset.createdAt)}`}
							folderId={asset.folderId}
							url={asset.url}
							workspaceId={workspaceId}
						/>
					</li>
				))}
			</ul>
			<div className='flex items-center justify-between gap-4 text-sm text-muted-foreground'>
				<span>{t('assets.total', { count: page.data.total })}</span>
				{(cursor || page.data.nextCursor) && (
					<Pagination aria-label={t('assets.pagination')} className='mx-0 w-auto'>
						<PaginationContent>
							{cursor && (
								<PaginationItem>
									<PaginationPrevious aria-label={t('assets.firstPage')} href={assetsListPath(null, folderId)} text={t('assets.firstPage')} />
								</PaginationItem>
							)}
							{page.data.nextCursor && (
								<PaginationItem>
									<PaginationNext aria-label={t('assets.nextPage')} href={assetsListPath(page.data.nextCursor, folderId)} text={t('assets.nextPage')} />
								</PaginationItem>
							)}
						</PaginationContent>
					</Pagination>
				)}
			</div>
		</>
	);
}
