import { notFound } from 'next/navigation';
import { BreadcrumbTitle } from '@/features/dashboard/components/breadcrumb-title';
import { getT } from '@/lib/i18n';
import { templatesForRequest } from '@/lib/templates/server';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { TemplateEditor } from './template-editor';

interface TemplateEditorContentProps {
	/** The route params: the template id. */
	readonly params: Promise<{ readonly id: string }>;
}

/**
 * The editor page body: loads the draft of a template of the active workspace.
 * Templates of other workspaces and malformed ids are a 404. It reads the
 * request, so the page renders it inside `<Suspense>`.
 */
export async function TemplateEditorContent({ params }: TemplateEditorContentProps) {
	const { id } = await params;
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the layout shows an empty state instead of the page.
	if (!workspace) return null;

	const template = await templatesForRequest.get(workspace.id, id);
	if (!template.ok) {
		if (template.error.code === 'not_found') notFound();
		const t = await getT();
		return <p className='p-4 text-sm text-destructive'>{t('templates.editor.loadFailed')}</p>;
	}

	return (
		<>
			<BreadcrumbTitle title={template.data.name} />
			<TemplateEditor document={template.data.document} key={template.data.id} name={template.data.name} templateId={template.data.id} workspaceId={workspace.id} />
		</>
	);
}
