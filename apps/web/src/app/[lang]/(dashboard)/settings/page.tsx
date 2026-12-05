import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { SettingsContent } from '@/features/settings/components/settings-content';
import { SettingsSkeleton } from '@/features/settings/components/settings-skeleton';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('settings.title') };
}

/** `/settings`: the profile and the settings of the active workspace. */
export default function SettingsPage() {
	return (
		<Suspense fallback={<SettingsSkeleton />}>
			<WorkspaceGate>
				<SettingsContent />
			</WorkspaceGate>
		</Suspense>
	);
}
