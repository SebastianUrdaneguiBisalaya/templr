import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { TemplatesContent } from '@/features/templates/components/templates-content';
import { TemplatesSkeleton } from '@/features/templates/components/templates-skeleton';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('templates.title') };
}

/** `/templates`: the templates of the active workspace. */
export default function TemplatesPage({ searchParams }: PageProps<'/[lang]/templates'>) {
	return (
		<Suspense fallback={<TemplatesSkeleton />}>
			<WorkspaceGate>
				<TemplatesContent searchParams={searchParams} />
			</WorkspaceGate>
		</Suspense>
	);
}
