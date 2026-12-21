import type { ReactNode } from 'react';

interface FeatureTileProps {
	/** A piece of the app's UI. */
	readonly children: ReactNode;
	/** Extra classes: the background color and the columns the tile takes. */
	readonly className: string;
	/** Makes the mockup take all the height left in the tile. */
	readonly fill?: boolean;
	readonly number: string;
	readonly text: string;
	readonly title: string;
}

/** A feature of the product: a pastel tile with its text and a mockup of the app. */
export function FeatureTile({ children, className, fill = false, number, text, title }: FeatureTileProps) {
	return (
		<article className={`flex min-w-0 flex-col gap-4 rounded-[22px] p-6 ${className}`}>
			<div className='flex items-baseline justify-between gap-4'>
				<h3 className='text-[21px] font-medium tracking-[-0.025em]'>{title}</h3>
				<span className='font-mono text-xs opacity-60'>{number}</span>
			</div>
			<p className='max-w-[48ch] text-[14.5px] text-ink-soft'>{text}</p>
			<div className={`app-ui overflow-hidden rounded-xl border border-ink bg-background text-sm ${fill ? 'flex-1' : 'mt-auto'}`}>{children}</div>
		</article>
	);
}
