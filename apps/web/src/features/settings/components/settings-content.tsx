import { can } from '@templr/auth/permissions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@templr/ui/components/card';
import { apiKeysForRequest } from '@/lib/api-keys/server';
import { getT } from '@/lib/i18n';
import { profileForRequest } from '@/lib/profile/server';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { loadSettingsSearchParams } from '../search-params';
import { AuditLog } from './audit-log';
import { AvatarField } from './avatar-field';
import { DeleteAccountButton } from './delete-account-button';
import { GeneralSettingsForm } from './general-settings-form';
import { ProfileForm } from './profile-form';
import { RateLimitSettingsForm } from './rate-limit-settings-form';

interface SettingsContentProps {
	/** The page's search params: the audit log page `cursor`. */
	readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/**
 * The settings page body: the user's profile (every member), then the
 * workspace's name and slug, the default API rate limit and the audit log,
 * each only for the roles that may use it, and deleting the account. It reads the request, so the page
 * renders it inside `<Suspense>`.
 */
export async function SettingsContent({ searchParams }: SettingsContentProps) {
	const t = await getT();
	const { cursor } = await loadSettingsSearchParams(searchParams);
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const canUpdate = can(workspace.roles, { organization: ['update'] });
	const canSetRateLimit = can(workspace.roles, { apiKey: ['update'] });
	const canReadAudit = can(workspace.roles, { auditLog: ['read'] });

	const [profile, rateLimit] = await Promise.all([profileForRequest.get(), canSetRateLimit ? apiKeysForRequest.getWorkspaceRateLimit(workspace.id) : null]);

	return (
		<div className='flex flex-1 flex-col gap-6 p-4'>
			<div>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{t('settings.title')}</h1>
				<p className='text-sm text-muted-foreground'>{t('settings.description')}</p>
			</div>
			<Card>
				<CardHeader>
					<CardTitle>{t('settings.profile.title')}</CardTitle>
					<CardDescription>{t('settings.profile.description')}</CardDescription>
				</CardHeader>
				<CardContent>
					{profile.ok ? (
						<div className='flex flex-col gap-6'>
							<AvatarField canChange={profile.data.canChangeAvatar} email={profile.data.email} image={profile.data.image} name={profile.data.name} />
							<ProfileForm email={profile.data.email} name={profile.data.name} />
						</div>
					) : (
						<p className='text-sm text-destructive'>{t('settings.profile.loadFailed')}</p>
					)}
				</CardContent>
			</Card>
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
						<AuditLog cursor={cursor ?? undefined} workspaceId={workspace.id} />
					</CardContent>
				</Card>
			)}
			<Card>
				<CardHeader>
					<CardTitle>{t('settings.deleteAccount.title')}</CardTitle>
					<CardDescription>{t('settings.deleteAccount.description')}</CardDescription>
				</CardHeader>
				<CardContent>
					<DeleteAccountButton />
				</CardContent>
			</Card>
		</div>
	);
}
