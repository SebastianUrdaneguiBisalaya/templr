import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BrandKitsContent } from '@/features/brand-kits/components/brand-kits-content';
import { BrandKitsSkeleton } from '@/features/brand-kits/components/brand-kits-skeleton';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('brandKits.title') };
}

/** `/brand-kits`: the brand kits of the active workspace. */
export default function BrandKitsPage() {
	return (
		<Suspense fallback={<BrandKitsSkeleton />}>
			<WorkspaceGate>
				<BrandKitsContent />
			</WorkspaceGate>
		</Suspense>
	);
}
