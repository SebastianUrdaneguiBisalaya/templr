import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { TemplateDocumentSkeleton } from '@/features/templates/components/template-document-skeleton';
import { VersionContent } from '@/features/templates/components/version-content';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('templates.versions.title') };
}

/** `/templates/:id/versions/:version`: a published version of a template, read-only. */
export default function TemplateVersionPage({ params }: PageProps<'/[lang]/templates/[id]/versions/[version]'>) {
	return (
		<Suspense fallback={<TemplateDocumentSkeleton />}>
			<WorkspaceGate>
				<VersionContent params={params} />
			</WorkspaceGate>
		</Suspense>
	);
}
