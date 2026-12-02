import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ComponentEditorContent } from '@/features/components/components/component-editor-content';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { TemplateDocumentSkeleton } from '@/features/templates/components/template-document-skeleton';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('components.editor.title') };
}

/** `/components/:id`: the editor of a component of the active workspace. */
export default function ComponentEditorPage({ params }: PageProps<'/[lang]/components/[id]'>) {
	return (
		<Suspense fallback={<TemplateDocumentSkeleton toolbar={false} />}>
			<WorkspaceGate>
				<ComponentEditorContent params={params} />
			</WorkspaceGate>
		</Suspense>
	);
}
