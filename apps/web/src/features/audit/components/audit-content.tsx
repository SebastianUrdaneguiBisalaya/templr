import type { AuditAction } from '@templr/audit/events';
import { can } from '@templr/auth/permissions';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@templr/ui/components/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { LockIcon, ScrollTextIcon } from 'lucide-react';
import { type BadgeTone, ToneBadge } from '@/features/dashboard/components/tone-badge';
import { apiKeysForRequest } from '@/lib/api-keys/server';
import { auditForRequest } from '@/lib/audit/server';
import { getLocale, getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { workspacesForRequest } from '@/lib/workspaces/server';
import { isAuditAction } from '../actions';
import { auditPath } from '../paths';
import { loadAuditSearchParams } from '../search-params';

interface AuditContentProps {
	/** The page's search params: the page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/** The color of each action: green adds, blue changes, violet publishes, red removes. */
const AUDIT_ACTION_TONES: Readonly<Record<AuditAction, BadgeTone>> = {
	'api_key.created': 'green',
	'api_key.rate_limit_changed': 'blue',
	'api_key.revoked': 'red',
	'asset.deleted': 'red',
	'asset.uploaded': 'green',
	'component.created': 'green',
	'component.deleted': 'red',
	'component.updated': 'blue',
	'invitation.sent': 'green',
	'member.removed': 'red',
	'member.role_changed': 'blue',
	'template.created': 'green',
	'template.deleted': 'red',
	'template.published': 'violet',
	'template.updated': 'blue',
	'workspace.ownership_transferred': 'violet',
	'workspace.rate_limit_changed': 'blue',
};

/**
 * The audit page body: the audit log of the active workspace, newest first,
 * with who did what and when, one page at a time. Members and API keys are
 * shown by name; removed ones by their kind. In the cloud, a note beside the
 * title says how many days of history the plan shows. Only roles that may
 * read the audit log (owners and admins) see it; others see a notice. It
 * reads the request, so the page renders it inside `<Suspense>`.
 */
export async function AuditContent({ searchParams }: AuditContentProps) {
	const t = await getT();
	const { cursor } = await loadAuditSearchParams(searchParams);
	const locale = await getLocale();
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	if (!can(workspace.roles, { auditLog: ['read'] })) {
		return (
			<Empty className='flex-1'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<LockIcon />
					</EmptyMedia>
					<EmptyTitle>{t('audit.forbidden.title')}</EmptyTitle>
					<EmptyDescription>{t('audit.forbidden.description')}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}

	const [page, members, keys] = await Promise.all([
		auditForRequest.list(workspace.id, { cursor: cursor ?? undefined }),
		workspacesForRequest.listMembers(workspace.id),
		apiKeysForRequest.list(workspace.id),
	]);
	const heading = (retentionDays: number | null) => (
		<div className='flex flex-wrap items-end justify-between gap-x-4 gap-y-2'>
			<div>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('audit.title')}</h1>
				<p className='text-sm text-muted-foreground'>{t('audit.description')}</p>
			</div>
			{retentionDays !== null && <p className='text-[13px] text-muted-foreground'>{retentionDays > 0 ? t('audit.retention', { count: retentionDays }) : t('audit.retentionNone')}</p>}
		</div>
	);

	if (!page.ok) {
		return (
			<div className='flex flex-1 flex-col gap-4 p-4'>
				{heading(null)}
				<p className='text-sm text-destructive'>{t('audit.loadFailed')}</p>
			</div>
		);
	}

	if (page.data.items.length === 0) {
		return (
			<div className='flex flex-1 flex-col gap-4 p-4'>
				{heading(page.data.retentionDays)}
				<Empty className='flex-1'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<ScrollTextIcon />
						</EmptyMedia>
						<EmptyTitle>{t('audit.empty.title')}</EmptyTitle>
						<EmptyDescription>{t('audit.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			</div>
		);
	}

	const memberNames = new Map(members.ok ? members.data.map(member => [member.userId, member.name]) : []);
	const keyNames = new Map(keys.ok ? keys.data.map(key => [key.id, key.name ?? t('apiKeys.unnamed')]) : []);
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			{heading(page.data.retentionDays)}
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{t('audit.columns.date')}</TableHead>
						<TableHead>{t('audit.columns.actor')}</TableHead>
						<TableHead>{t('audit.columns.action')}</TableHead>
						<TableHead>{t('audit.columns.details')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{page.data.items.map(event => {
						const actor =
							event.actor.type === 'user'
								? (memberNames.get(event.actor.id) ?? t('audit.formerMember'))
								: t('audit.apiKey', { name: keyNames.get(event.actor.id) ?? t('audit.revokedKey') });
						const name = event.metadata.name;
						return (
							<TableRow key={event.id}>
								<TableCell className='font-mono text-[13px] text-muted-foreground tabular-nums'>{dates.format(event.createdAt)}</TableCell>
								<TableCell>{actor}</TableCell>
								<TableCell>
									{isAuditAction(event.action) ? (
										<ToneBadge tone={AUDIT_ACTION_TONES[event.action]}>{t(`audit.action.${event.action}`)}</ToneBadge>
									) : (
										<ToneBadge tone='gray'>{event.action}</ToneBadge>
									)}
								</TableCell>
								<TableCell className='text-muted-foreground'>{typeof name === 'string' ? name : '—'}</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</Table>
			<div className='flex items-center justify-between gap-4 text-sm text-muted-foreground'>
				<span>{t('audit.total', { count: page.data.total })}</span>
				{(cursor || page.data.nextCursor) && (
					<Pagination aria-label={t('audit.pagination')} className='mx-0 w-auto'>
						<PaginationContent>
							{cursor && (
								<PaginationItem>
									<PaginationPrevious aria-label={t('audit.firstPage')} href={auditPath()} text={t('audit.firstPage')} />
								</PaginationItem>
							)}
							{page.data.nextCursor && (
								<PaginationItem>
									<PaginationNext aria-label={t('audit.nextPage')} href={auditPath(page.data.nextCursor)} text={t('audit.nextPage')} />
								</PaginationItem>
							)}
						</PaginationContent>
					</Pagination>
				)}
			</div>
		</div>
	);
}
