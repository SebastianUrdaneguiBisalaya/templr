import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@templr/ui/components/pagination';
import { BlocksIcon } from 'lucide-react';
import { OrderSelect } from '@/features/dashboard/components/order-select';
import { THUMBNAIL_GRID_CLASS, ThumbnailCard } from '@/features/dashboard/components/thumbnail-card';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { componentsForRequest } from '@/lib/components/server';
import { getLocale, getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { componentPath, componentsListPath, componentThumbnailPath } from '../paths';
import { loadComponentsSearchParams } from '../search-params';
import { ComponentRowActions } from './component-row-actions';
import { CreateComponentDialog } from './create-component-dialog';

interface ComponentsContentProps {
	/** The page's search params: the `order` and the page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The components page body: "New component" and the grid of the active
 * workspace's reusable components, with a preview. It reads the request, so the page renders
 * it inside `<Suspense>`.
 */
export async function ComponentsContent({ searchParams }: ComponentsContentProps) {
	const t = await getT();
	const locale = await getLocale();
	const { cursor, order } = await loadComponentsSearchParams(searchParams);
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const page = await componentsForRequest.list(workspace.id, { cursor: cursor ?? undefined, order });
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div className='flex items-center justify-between gap-4'>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('components.title')}</h1>
				<PermissionGate permission={{ action: 'create', resource: 'template' }}>
					<CreateComponentDialog workspaceId={workspace.id} />
				</PermissionGate>
			</div>
			<OrderSelect />
			{!page.ok ? (
				<p className='text-sm text-destructive'>{t('components.loadFailed')}</p>
			) : page.data.items.length === 0 ? (
				<Empty className='flex-1'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<BlocksIcon />
						</EmptyMedia>
						<EmptyTitle>{t('components.empty.title')}</EmptyTitle>
						<EmptyDescription>{t('components.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<>
					<div className={THUMBNAIL_GRID_CLASS}>
						{page.data.items.map(component => (
							<ThumbnailCard
								actions={<ComponentRowActions componentId={component.id} componentName={component.name} workspaceId={workspace.id} />}
								href={componentPath(component.id)}
								key={component.id}
								meta={t('components.updated', { date: dates.format(component.updatedAt) })}
								name={component.name}
								thumbnailSrc={componentThumbnailPath(workspace.id, component.id, component.updatedAt)}
							/>
						))}
					</div>
					<div className='flex items-center justify-between gap-4 text-sm text-muted-foreground'>
						<span>{t('components.total', { count: page.data.total })}</span>
						{(cursor || page.data.nextCursor) && (
							<Pagination aria-label={t('components.pagination')} className='mx-0 w-auto'>
								<PaginationContent>
									{cursor && (
										<PaginationItem>
											<PaginationPrevious aria-label={t('components.firstPage')} href={componentsListPath({ order })} text={t('components.firstPage')} />
										</PaginationItem>
									)}
									{page.data.nextCursor && (
										<PaginationItem>
											<PaginationNext aria-label={t('components.nextPage')} href={componentsListPath({ cursor: page.data.nextCursor, order })} text={t('components.nextPage')} />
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
