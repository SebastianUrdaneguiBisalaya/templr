interface EmailCardProps {
	/** The height of the card, in pixels. */
	readonly height: number;
	/** The URL of the email's HTML; without it the card is an empty slot. */
	readonly src?: string;
}

/**
 * A card of the wall, 300px wide: the email at its real width (600px) scaled to
 * half. A longer email is cut at the bottom, without a scrollbar. The frame is sandboxed, so the
 * email runs no scripts and its styles stay inside.
 */
export function EmailCard({ height, src }: EmailCardProps) {
	if (!src) return <div className='rounded-[10px] border border-dashed border-white/15 bg-white/5' style={{ height }} />;

	return (
		<div className='overflow-hidden rounded-[10px] bg-white' style={{ height }}>
			<iframe className='w-[600px] origin-top-left scale-50 border-0' loading='lazy' sandbox='' scrolling='no' src={src} style={{ height: height * 2 }} tabIndex={-1} title={src} />
		</div>
	);
}
