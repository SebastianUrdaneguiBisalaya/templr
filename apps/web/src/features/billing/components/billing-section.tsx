import type { ReactNode } from 'react';

interface BillingSectionProps {
	readonly children: ReactNode;
	readonly description: string;
	readonly title: string;
}

/**
 * One section of the subscription page: a hairline on top, its title and
 * description on the left and its content on the right; stacked on small
 * screens. No box or background: the hairlines alone separate sections.
 */
export function BillingSection({ children, description, title }: BillingSectionProps) {
	return (
		<section className='flex flex-wrap gap-x-12 gap-y-6 border-t py-8'>
			<div className='flex flex-[1_1_12rem] flex-col gap-1'>
				<h2 className='text-sm font-medium'>{title}</h2>
				<p className='text-[13px] leading-relaxed text-muted-foreground'>{description}</p>
			</div>
			<div className='flex min-w-0 flex-[999_1_32rem] flex-col'>{children}</div>
		</section>
	);
}
