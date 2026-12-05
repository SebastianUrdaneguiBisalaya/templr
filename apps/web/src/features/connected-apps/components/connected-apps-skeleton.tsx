import { PageHeading } from '@/features/dashboard/components/page-heading';
import { TableSkeleton } from '@/features/dashboard/components/table-skeleton';
import { getT } from '@/lib/i18n';

/** The connected apps page while it loads. */
export async function ConnectedAppsSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<PageHeading description={t('connectedApps.description')} title={t('connectedApps.title')} />
			<TableSkeleton columns={[t('connectedApps.columns.app'), t('connectedApps.columns.access'), t('connectedApps.columns.connected'), t('connectedApps.columns.lastApproved')]} rows={2} />
		</div>
	);
}
