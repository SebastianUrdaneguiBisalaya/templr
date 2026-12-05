import { can } from '@templr/auth/permissions';
import { PageSection } from '@/features/dashboard/components/page-section';
import { apiKeysForRequest } from '@/lib/api-keys/server';
import { getT } from '@/lib/i18n';
import { profileForRequest } from '@/lib/profile/server';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { AvatarField } from './avatar-field';
import { DeleteAccountButton } from './delete-account-button';
import { GeneralSettingsForm } from './general-settings-form';
import { ProfileForm } from './profile-form';
import { RateLimitSettingsForm } from './rate-limit-settings-form';

/**
 * The settings page body, one section under another: the user's profile
 * (every member), then the workspace's name and slug and the default API rate
 * limit, each only for the roles that may change it, and deleting the
 * account as a last row. The audit log has its own page. It reads the
 * request, so the page renders it inside `<Suspense>`.
 */
export async function SettingsContent() {
	const t = await getT();
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const canUpdate = can(workspace.roles, { organization: ['update'] });
	const canSetRateLimit = can(workspace.roles, { apiKey: ['update'] });

	const [profile, rateLimit] = await Promise.all([profileForRequest.get(), canSetRateLimit ? apiKeysForRequest.getWorkspaceRateLimit(workspace.id) : null]);

	return (
		<div className='flex flex-1 flex-col px-4 pt-4 pb-16 sm:px-8 sm:pt-10'>
			<div className='flex max-w-5xl flex-col'>
				<div className='flex flex-col gap-1 pb-8'>
					<h1 className='font-heading text-xl font-medium tracking-tight'>{t('settings.title')}</h1>
					<p className='text-sm text-muted-foreground'>{t('settings.description')}</p>
				</div>
				<PageSection description={t('settings.profile.description')} title={t('settings.profile.title')}>
					{profile.ok ? (
						<div className='flex max-w-xl flex-col gap-6'>
							<AvatarField canChange={profile.data.canChangeAvatar} email={profile.data.email} image={profile.data.image} name={profile.data.name} />
							<ProfileForm email={profile.data.email} name={profile.data.name} />
						</div>
					) : (
						<p className='text-sm text-destructive'>{t('settings.profile.loadFailed')}</p>
					)}
				</PageSection>
				{canUpdate && (
					<PageSection description={t('settings.general.description')} title={t('settings.general.title')}>
						<div className='max-w-xl'>
							<GeneralSettingsForm name={workspace.name} slug={workspace.slug} workspaceId={workspace.id} />
						</div>
					</PageSection>
				)}
				{rateLimit && (
					<PageSection description={t('settings.api.description')} title={t('settings.api.title')}>
						<div className='max-w-xl'>
							{rateLimit.ok ? (
								<RateLimitSettingsForm rateLimit={rateLimit.data} workspaceId={workspace.id} />
							) : (
								<p className='text-sm text-destructive'>{t('settings.api.loadFailed')}</p>
							)}
						</div>
					</PageSection>
				)}
				<section className='flex flex-wrap items-center justify-between gap-x-12 gap-y-4 border-t py-8'>
					<div className='flex max-w-xl flex-[1_1_20rem] flex-col gap-1'>
						<h2 className='text-sm font-medium text-destructive'>{t('settings.deleteAccount.title')}</h2>
						<p className='text-[13px] leading-relaxed text-muted-foreground'>{t('settings.deleteAccount.description')}</p>
					</div>
					<DeleteAccountButton />
				</section>
			</div>
		</div>
	);
}
