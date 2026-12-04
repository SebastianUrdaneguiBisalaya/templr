/** The bars of the footer, from left to right, with their background; the plain ones show the paper. */
const BARS = [
	{ id: 1, color: 'bg-lilac' },
	{ id: 2, color: 'bg-paper' },
	{ id: 3, color: 'bg-butter' },
	{ id: 4, color: 'bg-paper' },
	{ id: 5, color: 'bg-paper' },
	{ id: 6, color: 'bg-mint' },
	{ id: 7, color: 'bg-paper' },
	{ id: 8, color: 'bg-peach' },
	{ id: 9, color: 'bg-paper' },
	{ id: 10, color: 'bg-paper' },
	{ id: 11, color: 'bg-sky' },
	{ id: 12, color: 'bg-pink' },
] as const;

/**
 * A decorative row of vertical color bars in a rounded container. The
 * hairlines between the bars are the grid gap over the line color.
 */
export function ColorBars() {
	return (
		<div aria-hidden='true' className='grid grid-cols-12 gap-px overflow-hidden rounded-[22px] border border-line-strong bg-line-strong'>
			{BARS.map(bar => (
				<span key={bar.id} className={`h-[120px] ${bar.color}`} />
			))}
		</div>
	);
}
