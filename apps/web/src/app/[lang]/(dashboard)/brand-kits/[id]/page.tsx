import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BrandKitContent } from '@/features/brand-kits/components/brand-kit-content';
import { BrandKitSkeleton } from '@/features/brand-kits/components/brand-kit-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('brandKits.settings.title') };
}

/** `/brand-kits/:id`: the settings of a brand kit of the active workspace. */
export default function BrandKitPage({ params }: PageProps<'/[lang]/brand-kits/[id]'>) {
	return (
		<Suspense fallback={<BrandKitSkeleton />}>
			<WorkspaceGate>
				<BrandKitContent params={params} />
			</WorkspaceGate>
		</Suspense>
	);
}
