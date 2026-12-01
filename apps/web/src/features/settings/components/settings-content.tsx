import { can } from '@templr/auth/permissions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@templr/ui/components/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { LockIcon } from 'lucide-react';
import { readTextParam } from '@/features/templates/schemas';
import { apiKeysForRequest } from '@/lib/api-keys/server';
import { getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { AuditLog } from './audit-log';
import { GeneralSettingsForm } from './general-settings-form';
import { RateLimitSettingsForm } from './rate-limit-settings-form';

interface SettingsContentProps {
	/** The page's search params: the audit log page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The settings page body: the workspace's name and slug, the default API rate
 * limit and the audit log. Each section shows only to roles that may use it;
 * roles without any see a notice. It reads the request, so the page renders
 * it inside `<Suspense>`.
 */
export async function SettingsContent({ searchParams }: SettingsContentProps) {
	const t = await getT();
	const cursor = readTextParam((await searchParams).cursor);
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const canUpdate = can(workspace.roles, { organization: ['update'] });
	const canSetRateLimit = can(workspace.roles, { apiKey: ['update'] });
	const canReadAudit = can(workspace.roles, { auditLog: ['read'] });

	if (!canUpdate && !canSetRateLimit && !canReadAudit) {
		return (
			<Empty className='flex-1'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<LockIcon />
					</EmptyMedia>
					<EmptyTitle>{t('settings.forbidden.title')}</EmptyTitle>
					<EmptyDescription>{t('settings.forbidden.description')}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}

	const rateLimit = canSetRateLimit ? await apiKeysForRequest.getWorkspaceRateLimit(workspace.id) : null;

	return (
		<div className='flex flex-1 flex-col gap-6 p-4'>
			<div>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('settings.title')}</h1>
				<p className='text-sm text-muted-foreground'>{t('settings.description')}</p>
			</div>
			{canUpdate && (
				<Card>
					<CardHeader>
						<CardTitle>{t('settings.general.title')}</CardTitle>
						<CardDescription>{t('settings.general.description')}</CardDescription>
					</CardHeader>
					<CardContent>
						<GeneralSettingsForm name={workspace.name} slug={workspace.slug} workspaceId={workspace.id} />
					</CardContent>
				</Card>
			)}
			{rateLimit && (
				<Card>
					<CardHeader>
						<CardTitle>{t('settings.api.title')}</CardTitle>
						<CardDescription>{t('settings.api.description')}</CardDescription>
					</CardHeader>
					<CardContent>
						{rateLimit.ok ? <RateLimitSettingsForm rateLimit={rateLimit.data} workspaceId={workspace.id} /> : <p className='text-sm text-destructive'>{t('settings.api.loadFailed')}</p>}
					</CardContent>
				</Card>
			)}
			{canReadAudit && (
				<Card id='audit-log'>
					<CardHeader>
						<CardTitle>{t('settings.audit.title')}</CardTitle>
						<CardDescription>{t('settings.audit.description')}</CardDescription>
					</CardHeader>
					<CardContent>
						<AuditLog cursor={cursor} workspaceId={workspace.id} />
					</CardContent>
				</Card>
			)}
		</div>
	);
}
