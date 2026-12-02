import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WorkspaceGate } from '@/features/dashboard/components/workspace-gate';
import { TemplateDocumentSkeleton } from '@/features/templates/components/template-document-skeleton';
import { TemplateEditorContent } from '@/features/templates/components/template-editor-content';
import { getT } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('templates.editor.title') };
}

/** `/templates/:id`: the editor of a template of the active workspace. */
export default function TemplateEditorPage({ params }: PageProps<'/[lang]/templates/[id]'>) {
	return (
		<Suspense fallback={<TemplateDocumentSkeleton toolbar={false} />}>
			<WorkspaceGate>
				<TemplateEditorContent params={params} />
			</WorkspaceGate>
		</Suspense>
	);
}
