import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@templr/ui/components/pagination';
import { ImageIcon } from 'lucide-react';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { readTextParam } from '@/features/templates/schemas';
import { assetsForRequest } from '@/lib/assets/server';
import { getLocale, getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { assetsListPath } from '../paths';
import { AssetCard } from './asset-card';
import { UploadAssetButton } from './upload-asset-button';

interface AssetsContentProps {
	/** The page's search params: the page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The assets page body: "Upload image" and the gallery of the active
 * workspace's images, newest first. It reads the request, so the page renders
 * it inside `<Suspense>`.
 */
export async function AssetsContent({ searchParams }: AssetsContentProps) {
	const t = await getT();
	const locale = await getLocale();
	const cursor = readTextParam((await searchParams).cursor);
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the layout shows an empty state instead of the page.
	if (!workspace) return null;

	const page = await assetsForRequest.list(workspace.id, { cursor });
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
	const sizes = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, style: 'unit', unit: 'kilobyte' });

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div className='flex items-center justify-between gap-4'>
				<div>
					<h1 className='font-heading text-xl font-medium tracking-tight'>{t('assets.title')}</h1>
					<p className='text-sm text-muted-foreground'>{t('assets.description')}</p>
				</div>
				<PermissionGate permission={{ action: 'update', resource: 'template' }}>
					<UploadAssetButton workspaceId={workspace.id} />
				</PermissionGate>
			</div>
			{!page.ok ? (
				<p className='text-sm text-destructive'>{t('assets.loadFailed')}</p>
			) : page.data.items.length === 0 ? (
				<Empty className='flex-1'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<ImageIcon />
						</EmptyMedia>
						<EmptyTitle>{t('assets.empty.title')}</EmptyTitle>
						<EmptyDescription>{t('assets.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<>
					<ul className='grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'>
						{page.data.items.map(asset => (
							<li key={asset.id}>
								<AssetCard assetId={asset.id} details={`${sizes.format(asset.sizeBytes / 1024)} · ${dates.format(asset.createdAt)}`} url={asset.url} workspaceId={workspace.id} />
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
											<PaginationPrevious aria-label={t('assets.firstPage')} href={assetsListPath()} text={t('assets.firstPage')} />
										</PaginationItem>
									)}
									{page.data.nextCursor && (
										<PaginationItem>
											<PaginationNext aria-label={t('assets.nextPage')} href={assetsListPath(page.data.nextCursor)} text={t('assets.nextPage')} />
										</PaginationItem>
									)}
								</PaginationContent>
							</Pagination>
						)}
					</div>
				</>
			)}
		</div>
	);
}
