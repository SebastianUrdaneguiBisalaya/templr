import { Skeleton } from '@templr/ui/components/skeleton';
import { PageSectionSkeleton } from '@/features/dashboard/components/page-section';

/** The Billing page of the dashboard while it loads: header, then the plan, usage and payments sections. */
export function SubscriptionSkeleton() {
	return (
		<div className='flex flex-1 flex-col px-4 pt-4 pb-16 sm:px-8 sm:pt-10'>
			<div className='flex max-w-5xl flex-col'>
				<div className='flex flex-col gap-2 pb-8'>
					<Skeleton className='h-6 w-32' />
					<Skeleton className='h-4 w-64' />
				</div>
				<PageSectionSkeleton rows={3} />
				<PageSectionSkeleton rows={3} />
				<PageSectionSkeleton rows={4} />
			</div>
		</div>
	);
}
