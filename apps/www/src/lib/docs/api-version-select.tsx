'use client';

import Link from 'fumadocs-core/link';
import { Popover, PopoverContent, PopoverTrigger } from 'fumadocs-ui/components/ui/popover';
import { useState } from 'react';

/** A version of the REST API and the page of the API reference it opens. */
export interface ApiVersionLink {
	readonly url: string;
	readonly version: string;
}

/** The props of {@link ApiVersionSelect}. */
export interface ApiVersionSelectProps {
	/** The version of the current page. */
	readonly current: string;
	/** The accessible name of the select, in the page's locale. */
	readonly label: string;
	/** Every version of the API reference, oldest first. */
	readonly versions: readonly ApiVersionLink[];
}

/**
 * The version select of the API reference pages: it opens the same operation
 * in another version of the API, or the first page of that version when the
 * operation does not exist there. Styled like the sidebar SDK selector.
 */
export function ApiVersionSelect({ current, label, versions }: ApiVersionSelectProps) {
	const [open, setOpen] = useState(false);

	return (
		<Popover onOpenChange={setOpen} open={open}>
			<PopoverTrigger
				aria-label={label}
				className='flex items-center gap-2 rounded-lg border bg-fd-secondary/50 px-2.5 py-1.5 font-mono text-fd-secondary-foreground text-sm transition-colors hover:bg-fd-accent data-[popup-open]:bg-fd-accent data-[popup-open]:text-fd-accent-foreground'
			>
				{current}
				<svg aria-hidden='true' className='size-3.5 text-fd-muted-foreground' fill='none' stroke='currentColor' strokeWidth={2} viewBox='0 0 24 24'>
					<path d='m7 15 5 5 5-5M7 9l5-5 5 5' strokeLinecap='round' strokeLinejoin='round' />
				</svg>
			</PopoverTrigger>
			<PopoverContent align='start' className='flex min-w-28 flex-col gap-1 p-1'>
				{versions.map(({ url, version }) => (
					<Link
						className='flex items-center justify-between gap-4 rounded-lg px-2 py-1.5 font-mono text-sm hover:bg-fd-accent hover:text-fd-accent-foreground'
						href={url}
						key={version}
						onClick={() => setOpen(false)}
					>
						{version}
						<svg
							aria-hidden='true'
							className={version === current ? 'size-3.5 text-fd-primary' : 'invisible size-3.5'}
							fill='none'
							stroke='currentColor'
							strokeWidth={2}
							viewBox='0 0 24 24'
						>
							<path d='M20 6 9 17l-5-5' strokeLinecap='round' strokeLinejoin='round' />
						</svg>
					</Link>
				))}
			</PopoverContent>
		</Popover>
	);
}
