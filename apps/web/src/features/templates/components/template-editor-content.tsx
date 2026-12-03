import { notFound } from 'next/navigation';
import { BreadcrumbLabels } from '@/features/dashboard/components/breadcrumb-labels';
import { getT } from '@/lib/i18n';
import { templatesForRequest } from '@/lib/templates/server';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { TemplateEditor } from './template-editor';
import { TemplateName } from './template-name';

/** How many of the latest versions the history shows. */
const VERSION_HISTORY_LIMIT = 50;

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
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const template = await templatesForRequest.get(workspace.id, id);
	if (!template.ok) {
		if (template.error.code === 'not_found') notFound();
		const t = await getT();
		return (
			<>
				{/* No name to show: hide the id instead of a breadcrumb skeleton. */}
				<BreadcrumbLabels labels={{ [id]: null }} />
				<p className='p-4 text-sm text-destructive'>{t('templates.editor.loadFailed')}</p>
			</>
		);
	}

	const versions = await templatesForRequest.listVersions(workspace.id, id, { limit: VERSION_HISTORY_LIMIT });
	const history = versions.ok ? versions.data : { items: [], total: 0 };

	return (
		<>
			<BreadcrumbLabels labels={{ [template.data.id]: <TemplateName name={template.data.name} templateId={template.data.id} workspaceId={workspace.id} /> }} />
			<TemplateEditor
				document={template.data.document}
				key={template.data.id}
				name={template.data.name}
				templateId={template.data.id}
				totalVersions={history.total}
				versions={history.items.map(({ name, publishedAt, version }) => ({ name, publishedAt, version }))}
				workspaceId={workspace.id}
			/>
		</>
	);
}
