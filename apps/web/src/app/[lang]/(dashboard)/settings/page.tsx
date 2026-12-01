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

/** `/settings`: the settings and audit log of the active workspace. */
export default function SettingsPage({ searchParams }: PageProps<'/[lang]/settings'>) {
	return (
		<Suspense fallback={<SettingsSkeleton />}>
			<WorkspaceGate>
				<SettingsContent searchParams={searchParams} />
			</WorkspaceGate>
		</Suspense>
	);
}
