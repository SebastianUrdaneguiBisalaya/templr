import { Skeleton } from '@templr/ui/components/skeleton';

/** One section while it loads: its title and description beside its content, like `BillingSection`. */
function SectionSkeleton({ rows }: { readonly rows: number }) {
	return (
		<div className='flex flex-wrap gap-x-12 gap-y-6 border-t py-8'>
			<div className='flex flex-[1_1_12rem] flex-col gap-2'>
				<Skeleton className='h-4 w-24' />
				<Skeleton className='h-3 w-40' />
			</div>
			<div className='flex min-w-0 flex-[999_1_32rem] flex-col gap-4'>
				{Array.from({ length: rows }, (_, row) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders.
					<Skeleton className='h-5 w-full' key={row} />
				))}
			</div>
		</div>
	);
}

/** The Billing page of the dashboard while it loads: header, then the plan, usage and payments sections. */
export function SubscriptionSkeleton() {
	return (
		<div className='flex flex-1 flex-col px-4 pt-4 pb-16 sm:px-8 sm:pt-10'>
			<div className='flex max-w-5xl flex-col'>
				<div className='flex flex-col gap-2 pb-8'>
					<Skeleton className='h-6 w-32' />
					<Skeleton className='h-4 w-64' />
				</div>
				<SectionSkeleton rows={3} />
				<SectionSkeleton rows={3} />
				<SectionSkeleton rows={4} />
			</div>
		</div>
	);
}
