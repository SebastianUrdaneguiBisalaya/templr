import { Card } from '@templr/ui/components/card';
import { Skeleton } from '@templr/ui/components/skeleton';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** The columns of a grid of {@link ThumbnailCard}s, from one on phones to four on wide screens. */
export const THUMBNAIL_GRID_CLASS = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4';

/** The preview area of a card, the same in the card and its skeleton. */
const PREVIEW_CLASS = 'relative aspect-[4/3] overflow-hidden border-b bg-muted';

interface ThumbnailCardProps {
	/** What sits next to the name, e.g. the row actions menu. */
	readonly actions?: ReactNode;
	/** What sits on the preview's top right corner, e.g. a status badge. */
	readonly badge?: ReactNode;
	/** The page the card opens. */
	readonly href: string;
	/** A secondary line under the name, e.g. the last update. */
	readonly meta: ReactNode;
	readonly name: string;
	/** The thumbnail URL, e.g. `templateThumbnailPath(...)`. */
	readonly thumbnailSrc: string;
}

/**
 * A card of a list with a preview of the email: the thumbnail, scaled down and
 * not interactive, loads only when the card is near the screen. The whole
 * card opens `href`; the actions stay clickable above it.
 */
export function ThumbnailCard({ actions, badge, href, meta, name, thumbnailSrc }: ThumbnailCardProps) {
	return (
		<Card className='relative gap-0 py-0 transition-shadow hover:shadow-md'>
			<div className={PREVIEW_CLASS}>
				<iframe
					className='pointer-events-none absolute top-0 left-0 h-[250%] w-[250%] origin-top-left scale-[0.4] border-0 bg-white'
					loading='lazy'
					// No permissions at all: the HTML can neither run scripts nor reach this app.
					sandbox=''
					src={thumbnailSrc}
					tabIndex={-1}
					title={name}
				/>
				{badge && <div className='absolute top-2 right-2'>{badge}</div>}
			</div>
			<div className='flex items-start justify-between gap-2 p-3'>
				<div className='min-w-0'>
					<Link className='block truncate font-medium after:absolute after:inset-0 after:content-[""]' href={href}>
						{name}
					</Link>
					<p className='truncate text-xs text-muted-foreground'>{meta}</p>
				</div>
				{actions && <div className='relative z-10'>{actions}</div>}
			</div>
		</Card>
	);
}

interface ThumbnailGridSkeletonProps {
	/** How many placeholder cards to show. */
	readonly cards?: number;
}

/** A grid of {@link ThumbnailCard}s while it loads. */
export function ThumbnailGridSkeleton({ cards = 8 }: ThumbnailGridSkeletonProps) {
	return (
		<div className={THUMBNAIL_GRID_CLASS}>
			{Array.from({ length: cards }, (_, index) => (
				// The cards are placeholders with no identity; their order never changes.
				// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders.
				<Card className='gap-0 py-0' key={index}>
					<Skeleton className={`${PREVIEW_CLASS} rounded-none`} />
					<div className='flex flex-col gap-2 p-3'>
						<Skeleton className='h-4 w-2/3' />
						<Skeleton className='h-3 w-1/3' />
					</div>
				</Card>
			))}
		</div>
	);
}
