import type { AuditAction } from '@templr/audit/events';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@templr/ui/components/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { ScrollTextIcon } from 'lucide-react';
import { type BadgeTone, ToneBadge } from '@/features/dashboard/components/tone-badge';
import { apiKeysForRequest } from '@/lib/api-keys/server';
import { auditForRequest } from '@/lib/audit/server';
import { getLocale, getT } from '@/lib/i18n';
import { workspacesForRequest } from '@/lib/workspaces/server';
import { settingsAuditPath } from '../paths';
import { isAuditAction } from '../schemas';

interface AuditLogProps {
	/** The audit log page cursor; none is the first page. */
	readonly cursor: string | undefined;
	readonly workspaceId: string;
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
 * The audit log of the workspace, newest first, with who did what and when.
 * Members and API keys are shown by name; removed ones by their kind. In the
 * cloud, a note says how many days of history the plan shows. Owners and admins.
 */
export async function AuditLog({ cursor, workspaceId }: AuditLogProps) {
	const t = await getT();
	const locale = await getLocale();
	const [page, members, keys] = await Promise.all([auditForRequest.list(workspaceId, { cursor }), workspacesForRequest.listMembers(workspaceId), apiKeysForRequest.list(workspaceId)]);

	if (!page.ok) return <p className='text-sm text-destructive'>{t('settings.audit.loadFailed')}</p>;
	const { retentionDays } = page.data;
	const retention =
		retentionDays === null ? null : (
			<p className='text-sm text-muted-foreground'>{retentionDays > 0 ? t('settings.audit.retention', { count: retentionDays }) : t('settings.audit.retentionNone')}</p>
		);
	if (page.data.items.length === 0) {
		return (
			<div className='flex flex-col gap-4'>
				{retention}
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<ScrollTextIcon />
						</EmptyMedia>
						<EmptyTitle>{t('settings.audit.empty.title')}</EmptyTitle>
						<EmptyDescription>{t('settings.audit.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			</div>
		);
	}

	const memberNames = new Map(members.ok ? members.data.map(member => [member.userId, member.name]) : []);
	const keyNames = new Map(keys.ok ? keys.data.map(key => [key.id, key.name ?? t('apiKeys.unnamed')]) : []);
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

	return (
		<div className='flex flex-col gap-4'>
			{retention}
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>{t('settings.audit.columns.date')}</TableHead>
						<TableHead>{t('settings.audit.columns.actor')}</TableHead>
						<TableHead>{t('settings.audit.columns.action')}</TableHead>
						<TableHead>{t('settings.audit.columns.details')}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{page.data.items.map(event => {
						const actor =
							event.actor.type === 'user'
								? (memberNames.get(event.actor.id) ?? t('settings.audit.formerMember'))
								: t('settings.audit.apiKey', { name: keyNames.get(event.actor.id) ?? t('settings.audit.revokedKey') });
						const name = event.metadata.name;
						return (
							<TableRow key={event.id}>
								<TableCell className='text-muted-foreground'>{dates.format(event.createdAt)}</TableCell>
								<TableCell>{actor}</TableCell>
								<TableCell>
									{isAuditAction(event.action) ? (
										<ToneBadge tone={AUDIT_ACTION_TONES[event.action]}>{t(`settings.audit.action.${event.action}`)}</ToneBadge>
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
				<span>{t('settings.audit.total', { count: page.data.total })}</span>
				{(cursor || page.data.nextCursor) && (
					<Pagination aria-label={t('settings.audit.pagination')} className='mx-0 w-auto'>
						<PaginationContent>
							{cursor && (
								<PaginationItem>
									<PaginationPrevious aria-label={t('settings.audit.firstPage')} href={settingsAuditPath()} text={t('settings.audit.firstPage')} />
								</PaginationItem>
							)}
							{page.data.nextCursor && (
								<PaginationItem>
									<PaginationNext aria-label={t('settings.audit.nextPage')} href={settingsAuditPath(page.data.nextCursor)} text={t('settings.audit.nextPage')} />
								</PaginationItem>
							)}
						</PaginationContent>
					</Pagination>
				)}
			</div>
		</div>
	);
}
