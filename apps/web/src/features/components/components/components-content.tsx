import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@templr/ui/components/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { BlocksIcon } from 'lucide-react';
import Link from 'next/link';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { readTextParam } from '@/features/templates/schemas';
import { componentsForRequest } from '@/lib/components/server';
import { getLocale, getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { componentPath, componentsListPath } from '../paths';
import { ComponentRowActions } from './component-row-actions';
import { CreateComponentDialog } from './create-component-dialog';

interface ComponentsContentProps {
	/** The page's search params: the page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The components page body: "New component" and the table of the active
 * workspace's reusable components. It reads the request, so the page renders
 * it inside `<Suspense>`.
 */
export async function ComponentsContent({ searchParams }: ComponentsContentProps) {
	const t = await getT();
	const locale = await getLocale();
	const cursor = readTextParam((await searchParams).cursor);
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const page = await componentsForRequest.list(workspace.id, { cursor });
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div className='flex items-center justify-between gap-4'>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('components.title')}</h1>
				<PermissionGate permission={{ action: 'create', resource: 'template' }}>
					<CreateComponentDialog workspaceId={workspace.id} />
				</PermissionGate>
			</div>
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
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>{t('components.columns.name')}</TableHead>
								<TableHead>{t('components.columns.updated')}</TableHead>
								<TableHead className='w-12'>
									<span className='sr-only'>{t('components.actions')}</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{page.data.items.map(component => (
								<TableRow key={component.id}>
									<TableCell className='font-medium'>
										<Link className='hover:underline' href={componentPath(component.id)}>
											{component.name}
										</Link>
									</TableCell>
									<TableCell className='text-muted-foreground'>{dates.format(component.updatedAt)}</TableCell>
									<TableCell>
										<ComponentRowActions componentId={component.id} componentName={component.name} workspaceId={workspace.id} />
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
					<div className='flex items-center justify-between gap-4 text-sm text-muted-foreground'>
						<span>{t('components.total', { count: page.data.total })}</span>
						{(cursor || page.data.nextCursor) && (
							<Pagination aria-label={t('components.pagination')} className='mx-0 w-auto'>
								<PaginationContent>
									{cursor && (
										<PaginationItem>
											<PaginationPrevious aria-label={t('components.firstPage')} href={componentsListPath()} text={t('components.firstPage')} />
										</PaginationItem>
									)}
									{page.data.nextCursor && (
										<PaginationItem>
											<PaginationNext aria-label={t('components.nextPage')} href={componentsListPath(page.data.nextCursor)} text={t('components.nextPage')} />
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
