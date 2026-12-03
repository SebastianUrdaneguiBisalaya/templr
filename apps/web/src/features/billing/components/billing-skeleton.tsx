import { Skeleton } from '@templr/ui/components/skeleton';

/** The billing page while it loads: header, checkout grid and history. */
export function BillingSkeleton() {
	return (
		<div className='mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 p-4 md:p-8'>
			<div className='flex flex-col gap-2'>
				<Skeleton className='h-6 w-32' />
				<Skeleton className='h-4 w-72' />
			</div>
			<div className='grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]'>
				<div className='flex flex-col gap-4'>
					<Skeleton className='h-16 w-full' />
					<Skeleton className='h-16 w-full' />
					<Skeleton className='h-40 w-full' />
				</div>
				<Skeleton className='h-80 w-full' />
			</div>
			<Skeleton className='h-32 w-full' />
		</div>
	);
}
