import { can } from '@templr/auth/permissions';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { KeyRoundIcon, LockIcon } from 'lucide-react';
import { ToneBadge } from '@/features/dashboard/components/tone-badge';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { apiKeysForRequest } from '@/lib/api-keys/server';
import { getLocale, getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { expiresSoon, isExpired } from '../schemas';
import { ApiKeyRowActions } from './api-key-row-actions';
import { CreateApiKeyDialog } from './create-api-key-dialog';
import { RateLimitLabel } from './rate-limit-label';

/**
 * The API keys page body: "New key" and the table of the active workspace's
 * keys with their scope, expiration, status and rate limit. Only owners and
 * admins manage keys; other roles see a notice. It reads the request, so the
 * page renders it inside `<Suspense>`.
 */
export async function ApiKeysContent() {
	const t = await getT();
	const locale = await getLocale();
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	if (!can(workspace.roles, { apiKey: ['read'] })) {
		return (
			<Empty className='flex-1'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<LockIcon />
					</EmptyMedia>
					<EmptyTitle>{t('apiKeys.forbidden.title')}</EmptyTitle>
					<EmptyDescription>{t('apiKeys.forbidden.description')}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}

	const keys = await apiKeysForRequest.list(workspace.id);
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
	const now = new Date();

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div className='flex items-center justify-between gap-4'>
				<div>
					<h1 className='font-heading text-xl font-medium tracking-tight'>{t('apiKeys.title')}</h1>
					<p className='text-sm text-muted-foreground'>{t('apiKeys.description')}</p>
				</div>
				<PermissionGate permission={{ action: 'create', resource: 'apiKey' }}>
					<CreateApiKeyDialog workspaceId={workspace.id} />
				</PermissionGate>
			</div>
			{!keys.ok ? (
				<p className='text-sm text-destructive'>{t('apiKeys.loadFailed')}</p>
			) : keys.data.length === 0 ? (
				<Empty className='flex-1'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<KeyRoundIcon />
						</EmptyMedia>
						<EmptyTitle>{t('apiKeys.empty.title')}</EmptyTitle>
						<EmptyDescription>{t('apiKeys.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>{t('apiKeys.columns.name')}</TableHead>
							<TableHead>{t('apiKeys.columns.scope')}</TableHead>
							<TableHead>{t('apiKeys.columns.status')}</TableHead>
							<TableHead>{t('apiKeys.columns.expires')}</TableHead>
							<TableHead>{t('apiKeys.columns.rateLimit')}</TableHead>
							<TableHead>{t('apiKeys.columns.lastUsed')}</TableHead>
							<TableHead className='w-12'>
								<span className='sr-only'>{t('apiKeys.actions')}</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{keys.data.map(key => {
							const name = key.name ?? t('apiKeys.unnamed');
							const expired = isExpired(key.expiresAt, now);
							return (
								<TableRow key={key.id}>
									<TableCell>
										<p className='font-medium'>{name}</p>
										{key.start && <p className='font-mono text-xs text-muted-foreground'>{key.start}…</p>}
									</TableCell>
									<TableCell>
										{key.scope ? (
											<ToneBadge tone={key.scope === 'write' ? 'violet' : 'blue'}>{t(`apiKeys.scope.${key.scope}`)}</ToneBadge>
										) : (
											<span className='text-muted-foreground'>—</span>
										)}
									</TableCell>
									<TableCell>
										{expired ? (
											<ToneBadge tone='red'>{t('apiKeys.status.expired')}</ToneBadge>
										) : expiresSoon(key.expiresAt, now) ? (
											<ToneBadge tone='amber'>{t('apiKeys.status.expiringSoon')}</ToneBadge>
										) : (
											<ToneBadge tone='green'>{t('apiKeys.status.active')}</ToneBadge>
										)}
									</TableCell>
									<TableCell className='text-muted-foreground'>{key.expiresAt === null ? t('apiKeys.never') : dates.format(key.expiresAt)}</TableCell>
									<TableCell className='text-muted-foreground'>
										<RateLimitLabel rateLimit={key.rateLimit} />
									</TableCell>
									<TableCell className='text-muted-foreground'>{key.lastUsedAt === null ? t('apiKeys.neverUsed') : dates.format(key.lastUsedAt)}</TableCell>
									<TableCell>
										<ApiKeyRowActions keyId={key.id} keyName={name} rateLimit={key.rateLimit} workspaceId={workspace.id} />
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
			)}
		</div>
	);
}
