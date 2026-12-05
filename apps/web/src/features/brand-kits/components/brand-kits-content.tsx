import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';
import { PaletteIcon } from 'lucide-react';
import Link from 'next/link';
import { ToneBadge } from '@/features/dashboard/components/tone-badge';
import { PermissionGate } from '@/features/permissions/permission-gate';
import { brandKitsForRequest } from '@/lib/brand-kits/server';
import { getLocale, getT } from '@/lib/i18n';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { brandKitPath } from '../paths';
import { BrandKitRowActions } from './brand-kit-row-actions';
import { CreateBrandKitDialog } from './create-brand-kit-dialog';

/**
 * The brand kits page body: "New brand kit" and the table of the active
 * workspace's brand kits, the default first. Each name opens its settings.
 * It reads the request, so the page renders it inside `<Suspense>`.
 */
export async function BrandKitsContent() {
	const t = await getT();
	const locale = await getLocale();
	const workspace = (await getActiveWorkspace())?.active;
	// Without workspaces the page's `WorkspaceGate` shows an empty state instead.
	if (!workspace) return null;

	const brandKits = await brandKitsForRequest.list(workspace.id);
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<div className='flex items-center justify-between gap-4'>
				<div>
					<h1 className='font-heading text-xl font-medium tracking-tight'>{t('brandKits.title')}</h1>
					<p className='text-sm text-muted-foreground'>{t('brandKits.description')}</p>
				</div>
				<PermissionGate permission={{ action: 'create', resource: 'template' }}>
					<CreateBrandKitDialog workspaceId={workspace.id} />
				</PermissionGate>
			</div>
			{!brandKits.ok ? (
				<p className='text-sm text-destructive'>{t('brandKits.loadFailed')}</p>
			) : brandKits.data.length === 0 ? (
				<Empty className='flex-1'>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<PaletteIcon />
						</EmptyMedia>
						<EmptyTitle>{t('brandKits.empty.title')}</EmptyTitle>
						<EmptyDescription>{t('brandKits.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>{t('brandKits.columns.name')}</TableHead>
							<TableHead>{t('brandKits.columns.updated')}</TableHead>
							<TableHead className='w-12'>
								<span className='sr-only'>{t('brandKits.actions')}</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{brandKits.data.map(brandKit => (
							<TableRow key={brandKit.id}>
								<TableCell>
									<div className='flex items-center gap-2'>
										<Link className='font-medium hover:underline' href={brandKitPath(brandKit.id)}>
											{brandKit.name}
										</Link>
										{brandKit.isDefault && <ToneBadge tone='violet'>{t('brandKits.default')}</ToneBadge>}
									</div>
								</TableCell>
								<TableCell className='text-muted-foreground'>{dates.format(brandKit.updatedAt)}</TableCell>
								<TableCell>
									<BrandKitRowActions brandKitId={brandKit.id} brandKitName={brandKit.name} isDefault={brandKit.isDefault} workspaceId={workspace.id} />
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			)}
		</div>
	);
}
