import { Skeleton } from '@templr/ui/components/skeleton';

/** The Billing page of the dashboard while it loads: header, subscription panel and history. */
export function SubscriptionSkeleton() {
	return (
		<div className='flex flex-1 flex-col gap-8 p-4'>
			<div className='flex flex-col gap-2'>
				<Skeleton className='h-6 w-32' />
				<Skeleton className='h-4 w-64' />
			</div>
			<Skeleton className='h-44 w-full' />
			<Skeleton className='h-48 w-full' />
		</div>
	);
}
