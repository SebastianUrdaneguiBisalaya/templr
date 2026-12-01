import { Skeleton } from '@templr/ui/components/skeleton';
import { PageHeading } from '@/features/dashboard/components/page-heading';
import { TableSkeleton } from '@/features/dashboard/components/table-skeleton';
import { getT } from '@/lib/i18n';

/** The API keys page while it loads. */
export async function ApiKeysSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<PageHeading action={<Skeleton className='h-9 w-36' />} description={t('apiKeys.description')} title={t('apiKeys.title')} />
			<TableSkeleton
				columns={[
					t('apiKeys.columns.name'),
					t('apiKeys.columns.scope'),
					t('apiKeys.columns.status'),
					t('apiKeys.columns.expires'),
					t('apiKeys.columns.rateLimit'),
					t('apiKeys.columns.lastUsed'),
				]}
				rows={3}
			/>
		</div>
	);
}
