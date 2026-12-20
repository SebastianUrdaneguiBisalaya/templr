import { listTemplateVariables } from '@templr/templates/schemas';
import { Button } from '@templr/ui/components/button';
import { ArrowLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BreadcrumbLabels } from '@/features/dashboard/components/breadcrumb-labels';
import { getLocale, getT } from '@/lib/i18n';
import { templatesForRequest } from '@/lib/templates/server';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { templatePath } from '../paths';
import { TemplateDocumentViewer } from './template-document-viewer';
import { VersionPreview } from './version-preview';

interface VersionContentProps {
	/** The route params: the template id and the version number. */
	readonly params: Promise<{ readonly id: string; readonly version: string }>;
}

/**
 * A published version of a template of the active workspace, read-only.
 * Unknown templates or versions, and other workspaces, are a 404. It reads the
 * request, so the page renders it inside `<Suspense>`.
 */
export async function VersionContent({ params }: VersionContentProps) {
	const { id, version } = await params;
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const found = await templatesForRequest.getVersion(workspace.id, id, version);
	const t = await getT();
	if (!found.ok) {
		if (found.error.code === 'not_found') notFound();
		return (
			<>
				{/* No name to show: hide the id and version instead of a breadcrumb skeleton. */}
				<BreadcrumbLabels labels={{ [id]: null, [version]: null, versions: null }} />
				<p className='p-4 text-sm text-destructive'>{t('templates.versions.loadFailed')}</p>
			</>
		);
	}

	const locale = await getLocale();
	const publishedAt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(found.data.publishedAt);
	return (
		<div className='flex flex-1 flex-col'>
			<BreadcrumbLabels labels={{ [found.data.templateId]: found.data.name, [version]: `v${found.data.version}`, versions: null }} />
			<div className='flex items-center justify-between gap-4 border-b px-4 py-2'>
				<div className='min-w-0'>
					<h1 className='truncate font-heading text-base font-medium'>{t('templates.versions.heading', { name: found.data.name, version: found.data.version })}</h1>
					<p className='text-xs text-muted-foreground'>{t('templates.versions.publishedAt', { date: publishedAt })}</p>
				</div>
				<div className='flex items-center gap-3'>
					<VersionPreview
						fileName={`${found.data.name}-v${found.data.version}`}
						templateId={found.data.templateId}
						variables={listTemplateVariables(found.data.document)}
						version={found.data.version}
						workspaceId={workspace.id}
					/>
					<Button nativeButton={false} render={<Link href={templatePath(found.data.templateId)} />} size='sm' variant='outline'>
						<ArrowLeftIcon />
						{t('templates.versions.backToEditor')}
					</Button>
				</div>
			</div>
			<div className='flex-1 overflow-auto bg-muted/30 p-6'>
				<div className='mx-auto max-w-2xl rounded-lg border bg-background p-6'>
					<TemplateDocumentViewer document={found.data.document} />
				</div>
			</div>
		</div>
	);
}
