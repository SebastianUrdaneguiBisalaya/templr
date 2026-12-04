'use client';

import { type ReactNode, useEffect, useState } from 'react';

/** How far the page scrolls, in pixels, before the header shows its bottom border. */
const SCROLL_THRESHOLD = 8;

interface StickyHeaderProps {
	readonly children: ReactNode;
}

/**
 * The `<header>` of the navbar: sticky on top, over a translucent blurred
 * background, with a bottom border once the page is scrolled.
 */
export function StickyHeader({ children }: StickyHeaderProps) {
	const [scrolled, setScrolled] = useState(false);

	useEffect(() => {
		const update = () => setScrolled(window.scrollY > SCROLL_THRESHOLD);
		update();
		window.addEventListener('scroll', update, { passive: true });
		return () => window.removeEventListener('scroll', update);
	}, []);

	return (
		<header className={`sticky top-0 z-50 border-b bg-paper/86 backdrop-blur-[10px] backdrop-saturate-[1.4] transition-colors duration-300 ${scrolled ? 'border-line' : 'border-transparent'}`}>
			{children}
		</header>
	);
}
