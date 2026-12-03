import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@templr/ui/components/pagination';
import { FileTextIcon, SearchXIcon } from 'lucide-react';
import { OrderSelect } from '@/features/dashboard/components/order-select';
import { THUMBNAIL_GRID_CLASS, ThumbnailCard } from '@/features/dashboard/components/thumbnail-card';
import { ToneBadge } from '@/features/dashboard/components/tone-badge';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { getLocale, getT } from '@/lib/i18n';
import { templatesForRequest } from '@/lib/templates/server';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { templatePath, templatesListPath, templateThumbnailPath } from '../paths';
import { loadTemplatesSearchParams } from '../search-params';
import { CreateTemplateDialog } from './create-template-dialog';
import { ImportTemplateDialog } from './import-template-dialog';
import { TemplateRowActions } from './template-row-actions';
import { TemplateSearch } from './template-search';

interface TemplatesContentProps {
	/** The page's search params: the search text `q`, the `order` and the page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The templates page body: search, "New template" and the grid of the active
 * workspace's templates, with a preview and their status. It reads the request, so the page
 * renders it inside `<Suspense>`.
 */
export async function TemplatesContent({ searchParams }: TemplatesContentProps) {
	const t = await getT();
	const locale = await getLocale();
	const { cursor, order, q: rawQuery } = await loadTemplatesSearchParams(searchParams);
	const q = rawQuery.trim();
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const page = await templatesForRequest.browse(workspace.id, { cursor: cursor ?? undefined, order, q });
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div className='flex items-center justify-between gap-4'>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('templates.title')}</h1>
				<PermissionGate permission={{ action: 'create', resource: 'template' }}>
					<div className='flex items-center gap-2'>
						<ImportTemplateDialog workspaceId={workspace.id} />
						<CreateTemplateDialog workspaceId={workspace.id} />
					</div>
				</PermissionGate>
			</div>
			<div className='flex flex-wrap items-center gap-2'>
				<TemplateSearch />
				<OrderSelect />
			</div>
			{!page.ok ? (
				<p className='text-sm text-destructive'>{t('templates.loadFailed')}</p>
			) : page.data.items.length === 0 ? (
				<Empty className='flex-1'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>{q ? <SearchXIcon /> : <FileTextIcon />}</EmptyMedia>
						<EmptyTitle>{q ? t('templates.noResults.title') : t('templates.empty.title')}</EmptyTitle>
						<EmptyDescription>{q ? t('templates.noResults.description', { q }) : t('templates.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<>
					<div className={THUMBNAIL_GRID_CLASS}>
						{page.data.items.map(template => (
							<ThumbnailCard
								actions={<TemplateRowActions templateId={template.id} templateName={template.name} workspaceId={workspace.id} />}
								badge={
									template.latestVersion === null ? (
										<ToneBadge tone='amber'>{t('templates.status.draft')}</ToneBadge>
									) : (
										<ToneBadge tone='green'>{t('templates.status.published', { version: template.latestVersion })}</ToneBadge>
									)
								}
								href={templatePath(template.id)}
								key={template.id}
								meta={t('templates.updated', { date: dates.format(template.updatedAt) })}
								name={template.name}
								thumbnailSrc={templateThumbnailPath(workspace.id, template.id, template.updatedAt)}
							/>
						))}
					</div>
					<div className='flex items-center justify-between gap-4 text-sm text-muted-foreground'>
						<span>{t('templates.total', { count: page.data.total })}</span>
						{(cursor || page.data.nextCursor) && (
							<Pagination aria-label={t('templates.pagination')} className='mx-0 w-auto'>
								<PaginationContent>
									{cursor && (
										<PaginationItem>
											<PaginationPrevious aria-label={t('templates.firstPage')} href={templatesListPath({ order, q })} text={t('templates.firstPage')} />
										</PaginationItem>
									)}
									{page.data.nextCursor && (
										<PaginationItem>
											<PaginationNext aria-label={t('templates.nextPage')} href={templatesListPath({ cursor: page.data.nextCursor, order, q })} text={t('templates.nextPage')} />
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
