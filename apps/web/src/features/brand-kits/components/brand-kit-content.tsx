import { can } from '@templr/auth/permissions';
import { notFound } from 'next/navigation';
import { BreadcrumbLabels } from '@/features/dashboard/components/breadcrumb-labels';
import { ToneBadge } from '@/features/dashboard/components/tone-badge';
import { brandKitsForRequest } from '@/lib/brand-kits/server';
import { getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { BrandKitForm } from './brand-kit-form';

interface BrandKitContentProps {
	/** The route params: the brand kit id. */
	readonly params: Promise<{ readonly id: string }>;
}

/**
 * The settings page body of a brand kit of the active workspace: editable for
 * the roles that can change brand kits, read-only for viewers. Brand kits of
 * other workspaces and malformed ids are a 404. It reads the request, so the
 * page renders it inside `<Suspense>`.
 */
export async function BrandKitContent({ params }: BrandKitContentProps) {
	const { id } = await params;
	const t = await getT();
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const brandKit = await brandKitsForRequest.get(workspace.id, id);
	if (!brandKit.ok) {
		if (brandKit.error.code === 'not_found') notFound();
		return (
			<>
				{/* No name to show: hide the id instead of a breadcrumb skeleton. */}
				<BreadcrumbLabels labels={{ [id]: null }} />
				<p className='p-4 text-sm text-destructive'>{t('brandKits.settings.loadFailed')}</p>
			</>
		);
	}

	return (
		<div className='flex flex-1 flex-col px-4 pt-4 pb-16 sm:px-8 sm:pt-10'>
			<BreadcrumbLabels labels={{ [brandKit.data.id]: brandKit.data.name }} />
			<div className='flex max-w-5xl flex-col'>
				<div className='flex flex-col gap-1 pb-8'>
					<div className='flex items-center gap-2'>
						<h1 className='font-heading text-xl font-medium tracking-tight'>{brandKit.data.name}</h1>
						{brandKit.data.isDefault && <ToneBadge tone='violet'>{t('brandKits.default')}</ToneBadge>}
					</div>
					<p className='text-sm text-muted-foreground'>{t('brandKits.settings.description')}</p>
				</div>
				<BrandKitForm brandKit={brandKit.data} canEdit={can(workspace.roles, { template: ['update'] })} key={brandKit.data.id} workspaceId={workspace.id} />
			</div>
		</div>
	);
}
