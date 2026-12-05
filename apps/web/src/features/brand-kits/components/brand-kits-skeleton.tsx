import { Skeleton } from '@templr/ui/components/skeleton';
import { PageHeading } from '@/features/dashboard/components/page-heading';
import { TableSkeleton } from '@/features/dashboard/components/table-skeleton';
import { getT } from '@/lib/i18n';

/** The brand kits page while it loads. */
export async function BrandKitsSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<PageHeading action={<Skeleton className='h-9 w-40' />} description={t('brandKits.description')} title={t('brandKits.title')} />
			<TableSkeleton columns={[t('brandKits.columns.name'), t('brandKits.columns.updated')]} rows={3} />
		</div>
	);
}
