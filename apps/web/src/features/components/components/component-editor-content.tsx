import { notFound } from 'next/navigation';
import { BreadcrumbLabels } from '@/features/dashboard/components/breadcrumb-labels';
import { componentsForRequest } from '@/lib/components/server';
import { getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { ComponentEditor } from './component-editor';

interface ComponentEditorContentProps {
	/** The route params: the component id. */
	readonly params: Promise<{ readonly id: string }>;
}

/**
 * The component editor page body: loads a component of the active workspace.
 * Components of other workspaces and malformed ids are a 404. It reads the
 * request, so the page renders it inside `<Suspense>`.
 */
export async function ComponentEditorContent({ params }: ComponentEditorContentProps) {
	const { id } = await params;
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const component = await componentsForRequest.get(workspace.id, id);
	if (!component.ok) {
		if (component.error.code === 'not_found') notFound();
		const t = await getT();
		return (
			<>
				{/* No name to show: hide the id instead of a breadcrumb skeleton. */}
				<BreadcrumbLabels labels={{ [id]: null }} />
				<p className='p-4 text-sm text-destructive'>{t('components.editor.loadFailed')}</p>
			</>
		);
	}

	return (
		<>
			<BreadcrumbLabels labels={{ [component.data.id]: component.data.name }} />
			<ComponentEditor componentId={component.data.id} document={component.data.document} key={component.data.id} name={component.data.name} workspaceId={workspace.id} />
		</>
	);
}
