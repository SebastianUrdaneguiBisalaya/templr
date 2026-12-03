import { Skeleton } from '@templr/ui/components/skeleton';
import { PageHeading } from '@/features/dashboard/components/page-heading';
import { ThumbnailGridSkeleton } from '@/features/dashboard/components/thumbnail-card';
import { getT } from '@/lib/i18n';

/** The templates page while it loads. */
export async function TemplatesSkeleton() {
	const t = await getT();
	return (
		<div className='flex flex-1 flex-col gap-4 p-4'>
			<PageHeading action={<Skeleton className='h-9 w-36' />} title={t('templates.title')} />
			<div className='flex flex-wrap items-center gap-2'>
				<Skeleton className='h-9 w-full max-w-xs' />
				<Skeleton className='h-9 w-56' />
			</div>
			<ThumbnailGridSkeleton />
		</div>
	);
}
