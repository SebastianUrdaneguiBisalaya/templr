import { DEFAULT_BRAND_KIT_SETTINGS } from '@templr/brand-kits/schemas';
import { toTemplateBrand } from '@templr/brand-kits/tokens';
import { notFound } from 'next/navigation';
import { BreadcrumbLabels } from '@/features/dashboard/components/breadcrumb-labels';
import { brandKitsForRequest } from '@/lib/brand-kits/server';
import { getT } from '@/lib/i18n';
import { templatesForRequest } from '@/lib/templates/server';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import type { BrandKitOption } from './brand-context';
import { TemplateEditor } from './template-editor';

/** How many of the latest versions the history shows. */
const VERSION_HISTORY_LIMIT = 50;

interface TemplateEditorContentProps {
	/** The route params: the template id. */
	readonly params: Promise<{ readonly id: string }>;
}

/** The brand kits of the workspace with the brand each renders with, the default first; empty when they cannot be read. */
async function loadBrandKits(workspaceId: string): Promise<readonly BrandKitOption[]> {
	const list = await brandKitsForRequest.list(workspaceId);
	if (!list.ok) return [];
	const kits = await Promise.all(list.data.map(summary => brandKitsForRequest.get(workspaceId, summary.id)));
	return kits.flatMap(kit => (kit.ok ? [{ brand: toTemplateBrand(kit.data.settings), id: kit.data.id, isDefault: kit.data.isDefault, name: kit.data.name }] : []));
}

/**
 * The editor page body: loads the draft of a template of the active workspace.
 * Templates of other workspaces and malformed ids are a 404. The brand kits
 * of the workspace are loaded too, for the canvas and the brand kit picker. It reads the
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

	const [versions, brandKits] = await Promise.all([templatesForRequest.listVersions(workspace.id, id, { limit: VERSION_HISTORY_LIMIT }), loadBrandKits(workspace.id)]);
	const history = versions.ok ? versions.data : { items: [], total: 0 };

	return (
		<>
			<TemplateEditor
				brandKitId={template.data.brandKitId}
				brandKits={brandKits}
				defaultBrand={toTemplateBrand(DEFAULT_BRAND_KIT_SETTINGS)}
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
