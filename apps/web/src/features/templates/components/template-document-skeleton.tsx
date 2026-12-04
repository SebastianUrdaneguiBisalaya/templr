import { Skeleton } from '@templr/ui/components/skeleton';

interface TemplateDocumentSkeletonProps {
	/** Whether the page has a toolbar row above the canvas: a version does, the editor keeps its actions on the breadcrumb row. */
	readonly toolbar?: boolean;
}

/** The email placeholder lines of a template version. */
function DocumentLines() {
	return (
		<div className='mx-auto flex max-w-2xl flex-col gap-4 rounded-lg border bg-background p-6'>
			<Skeleton className='h-8 w-2/3' />
			<Skeleton className='h-4 w-full' />
			<Skeleton className='h-4 w-full' />
			<Skeleton className='h-4 w-5/6' />
			<Skeleton className='h-40 w-full' />
			<Skeleton className='h-9 w-32' />
		</div>
	);
}

/** The editor's side panel: its tabs and a grid of blocks. */
function EditorSidebarSkeleton() {
	return (
		<div className='flex w-80 shrink-0 flex-col border-l bg-background'>
			<div className='border-b p-2'>
				<Skeleton className='h-8 w-full' />
			</div>
			<div className='flex flex-col gap-2 p-3'>
				<Skeleton className='h-3 w-16' />
				<div className='grid grid-cols-2 gap-2'>
					{Array.from({ length: 8 }, (_, index) => (
						// Placeholders: they have no identity but their position.
						// biome-ignore lint/suspicious/noArrayIndexKey: static list that never reorders.
						<Skeleton className='h-18 w-full' key={index} />
					))}
				</div>
			</div>
		</div>
	);
}

/**
 * The template editor and a template version while they load. A version shows
 * its toolbar and placeholder lines; the editor shows a single soft block the
 * size of its email card and its side panel.
 */
export function TemplateDocumentSkeleton({ toolbar = true }: TemplateDocumentSkeletonProps) {
	if (!toolbar) {
		return (
			<div className='flex h-[calc(100svh-3rem)] md:h-[calc(100svh-4rem)]'>
				<div className='flex min-w-0 flex-1 flex-col bg-muted/30 p-6'>
					<Skeleton className='mx-auto w-[calc(600px+5rem)] max-w-full flex-1 rounded-none' />
				</div>
				<EditorSidebarSkeleton />
			</div>
		);
	}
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
				<DocumentLines />
			</div>
		</div>
	);
}
