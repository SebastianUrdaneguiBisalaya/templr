import { Skeleton } from '@templr/ui/components/skeleton';
import { PageHeading } from '@/features/dashboard/components/page-heading';
import { TableSkeleton } from '@/features/dashboard/components/table-skeleton';
import { getT } from '@/lib/i18n';

/** The members page while it loads. */
export async function MembersSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<PageHeading action={<Skeleton className='h-9 w-32' />} title={t('members.title')} />
			<TableSkeleton columns={[t('members.columns.member'), t('members.columns.role'), t('members.columns.joined')]} rows={3} />
		</div>
	);
}
