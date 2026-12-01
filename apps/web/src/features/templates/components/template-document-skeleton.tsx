import { Skeleton } from '@templr/ui/components/skeleton';

/** The template editor and a template version while they load: their toolbar and the email canvas. */
export function TemplateDocumentSkeleton() {
	return (
		<div className='flex flex-1 flex-col'>
			<div className='flex items-center justify-between gap-4 border-b px-4 py-2'>
				<Skeleton className='h-5 w-48' />
				<div className='flex items-center gap-3'>
					<Skeleton className='h-8 w-24' />
					<Skeleton className='h-8 w-24' />
				</div>
			</div>
			<div className='flex-1 overflow-auto bg-muted/30 p-6'>
				<div className='mx-auto flex max-w-2xl flex-col gap-4 rounded-lg border bg-background p-6'>
					<Skeleton className='h-8 w-2/3' />
					<Skeleton className='h-4 w-full' />
					<Skeleton className='h-4 w-full' />
					<Skeleton className='h-4 w-5/6' />
					<Skeleton className='h-40 w-full' />
					<Skeleton className='h-9 w-32' />
				</div>
			</div>
		</div>
	);
}
