import type { ReactNode } from 'react';

interface SectionHeadingProps {
	/** Shown at the right of the title on wide screens, below it on narrow ones: a short text or a control. */
	readonly aside?: ReactNode;
	readonly title: ReactNode;
}

/** The heading of a landing page section: a large title and, beside it, an optional text or control. */
export function SectionHeading({ aside, title }: SectionHeadingProps) {
	return (
		<div className='mb-12 grid items-end gap-10 md:grid-cols-2'>
			<h2 className='text-[clamp(34px,4.6vw,56px)] leading-[1.02] font-medium tracking-[-0.04em]'>{title}</h2>
			{aside && <div className='md:justify-self-end'>{aside}</div>}
		</div>
	);
}
