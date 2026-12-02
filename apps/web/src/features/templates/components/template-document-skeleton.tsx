import { Skeleton } from '@templr/ui/components/skeleton';

interface TemplateDocumentSkeletonProps {
	/** Whether the page has a toolbar row above the canvas: a version does, the editor keeps its actions on the breadcrumb row. */
	readonly toolbar?: boolean;
}

/** The template editor and a template version while they load: their toolbar, if any, and the email canvas. */
export function TemplateDocumentSkeleton({ toolbar = true }: TemplateDocumentSkeletonProps) {
	return (
		<div className='flex flex-1 flex-col'>
			{toolbar && (
				<div className='flex items-center justify-between gap-4 border-b px-4 py-2'>
					<Skeleton className='h-5 w-48' />
					<div className='flex items-center gap-3'>
						<Skeleton className='h-8 w-24' />
						<Skeleton className='h-8 w-24' />
					</div>
				</div>
			)}
			<div className={toolbar ? 'flex-1 overflow-auto bg-muted/30 p-6' : 'flex flex-1 flex-col bg-muted/30 p-6'}>
				<div
					className={
						toolbar
							? 'mx-auto flex max-w-2xl flex-col gap-4 rounded-lg border bg-background p-6'
							: 'mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 rounded-xl border bg-white px-10 py-8 shadow-xs'
					}
				>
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
