import { Skeleton } from '@templr/ui/components/skeleton';
import { PageSectionSkeleton } from '@/features/dashboard/components/page-section';

/** The settings page of a brand kit while it loads. */
export function BrandKitSkeleton() {
	return (
		<div className='flex flex-1 flex-col px-4 pt-4 pb-16 sm:px-8 sm:pt-10'>
			<div className='flex max-w-5xl flex-col'>
				<div className='flex flex-col gap-2 pb-8'>
					<Skeleton className='h-7 w-48' />
					<Skeleton className='h-4 w-72' />
				</div>
				<PageSectionSkeleton rows={1} />
				<PageSectionSkeleton rows={4} />
				<PageSectionSkeleton rows={4} />
			</div>
		</div>
	);
}
