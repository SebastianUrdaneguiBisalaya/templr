import { Skeleton } from '@templr/ui/components/skeleton';
import { cn } from '@templr/ui/lib/utils';
import type { ReactNode } from 'react';

interface PageSectionProps {
	readonly children: ReactNode;
	readonly className?: string;
	readonly description: string;
	/** Shows the title in the destructive color, for a section that deletes something. */
	readonly destructive?: boolean;
	readonly title: string;
}

/**
 * One section of a page of sections (settings, subscription): its title and
 * description on the left and its content on the right, stacked on small
 * screens. No box or background: a hairline separates it from the section
 * above; the first one, right under the page heading, has none.
 */
export function PageSection({ children, className, description, destructive = false, title }: PageSectionProps) {
	return (
		<section className={cn('flex flex-wrap gap-x-12 gap-y-6 border-t py-8 first-of-type:border-t-0 first-of-type:pt-0', className)}>
			<div className='flex flex-[1_1_12rem] flex-col gap-1'>
				<h2 className={cn('text-sm font-medium', destructive && 'text-destructive')}>{title}</h2>
				<p className='text-[13px] leading-relaxed text-muted-foreground'>{description}</p>
			</div>
			<div className='flex min-w-0 flex-[999_1_32rem] flex-col'>{children}</div>
		</section>
	);
}

/** A {@link PageSection} while it loads: placeholder title and description beside `rows` placeholder lines. */
export function PageSectionSkeleton({ rows }: { readonly rows: number }) {
	return (
		<section className='flex flex-wrap gap-x-12 gap-y-6 border-t py-8 first-of-type:border-t-0 first-of-type:pt-0'>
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
		</section>
	);
}
