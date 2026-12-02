import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@templr/ui/components/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { FileTextIcon, SearchXIcon } from 'lucide-react';
import Link from 'next/link';
import { ToneBadge } from '@/features/dashboard/components/tone-badge';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { getLocale, getT } from '@/lib/i18n';
import { templatesForRequest } from '@/lib/templates/server';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { templatePath, templatesListPath } from '../paths';
import { readTextParam } from '../schemas';
import { CreateTemplateDialog } from './create-template-dialog';
import { ImportTemplateDialog } from './import-template-dialog';
import { TemplateRowActions } from './template-row-actions';
import { TemplateSearch } from './template-search';

interface TemplatesContentProps {
	/** The page's search params: the search text `q` and the page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The templates page body: search, "New template" and the table of the active
 * workspace's templates with their status. It reads the request, so the page
 * renders it inside `<Suspense>`.
 */
export async function TemplatesContent({ searchParams }: TemplatesContentProps) {
	const t = await getT();
	const locale = await getLocale();
	const params = await searchParams;
	const q = readTextParam(params.q);
	const cursor = readTextParam(params.cursor);
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const page = await templatesForRequest.browse(workspace.id, { cursor, q });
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
			<TemplateSearch initialQuery={q ?? ''} />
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
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>{t('templates.columns.name')}</TableHead>
								<TableHead>{t('templates.columns.status')}</TableHead>
								<TableHead>{t('templates.columns.updated')}</TableHead>
								<TableHead className='w-12'>
									<span className='sr-only'>{t('templates.actions')}</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{page.data.items.map(template => (
								<TableRow key={template.id}>
									<TableCell className='font-medium'>
										<Link className='hover:underline' href={templatePath(template.id)}>
											{template.name}
										</Link>
									</TableCell>
									<TableCell>
										{template.latestVersion === null ? (
											<ToneBadge tone='amber'>{t('templates.status.draft')}</ToneBadge>
										) : (
											<ToneBadge tone='green'>{t('templates.status.published', { version: template.latestVersion })}</ToneBadge>
										)}
									</TableCell>
									<TableCell className='text-muted-foreground'>{dates.format(template.updatedAt)}</TableCell>
									<TableCell>
										<TemplateRowActions templateId={template.id} templateName={template.name} workspaceId={workspace.id} />
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
					<div className='flex items-center justify-between gap-4 text-sm text-muted-foreground'>
						<span>{t('templates.total', { count: page.data.total })}</span>
						{(cursor || page.data.nextCursor) && (
							<Pagination aria-label={t('templates.pagination')} className='mx-0 w-auto'>
								<PaginationContent>
									{cursor && (
										<PaginationItem>
											<PaginationPrevious aria-label={t('templates.firstPage')} href={templatesListPath({ q })} text={t('templates.firstPage')} />
										</PaginationItem>
									)}
									{page.data.nextCursor && (
										<PaginationItem>
											<PaginationNext aria-label={t('templates.nextPage')} href={templatesListPath({ cursor: page.data.nextCursor, q })} text={t('templates.nextPage')} />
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
