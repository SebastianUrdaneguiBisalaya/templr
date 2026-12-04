import Image from 'next/image';

/**
 * The Templr logo: the mark (`public/logo.png`) and the wordmark. The mark is
 * white on a transparent background, so it is inverted to show in ink.
 */
export function Logo() {
	return (
		<span className='inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em] text-ink'>
			<Image src='/logo.png' alt='' width={20} height={20} className='size-5 invert' />
			templr
		</span>
	);
}
