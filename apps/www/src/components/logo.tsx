/** The bars of the logo mark, from top to bottom: a heading and two lines of text. */
const BARS = ['w-full', 'w-[70%]', 'w-[45%]'] as const;

/** The Templr logo: the mark (a heading over two lines of text) and the wordmark. */
export function Logo() {
	return (
		<span className='inline-flex items-center gap-[9px] text-[17px] font-semibold tracking-[-0.02em] text-ink'>
			<span aria-hidden='true' className='grid w-4 grid-rows-[5px_3px_3px] gap-0.5'>
				{BARS.map(width => (
					<span key={width} className={`block rounded-[1.5px] bg-ink ${width}`} />
				))}
			</span>
			templr
		</span>
	);
}
