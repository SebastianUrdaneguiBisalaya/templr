import type { ReactNode } from 'react';

interface PageHeadingProps {
	/** What sits on the right, such as the page's main action. */
	readonly action?: ReactNode;
	readonly description?: string;
	readonly title: string;
}

/** The title row of a page skeleton, laid out like the loaded page. */
export function PageHeading({ action, description, title }: PageHeadingProps) {
	return (
		<div className='flex items-center justify-between gap-4'>
			<div>
				<h1 className='font-heading text-xl font-medium tracking-tight'>{title}</h1>
				{description && <p className='text-sm text-muted-foreground'>{description}</p>}
			</div>
			{action}
		</div>
	);
}
