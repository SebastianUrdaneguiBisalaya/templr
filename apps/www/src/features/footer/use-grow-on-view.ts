'use client';

import { gsap } from 'gsap';
import { useEffect, useRef } from 'react';

/**
 * Grows with GSAP, from the bottom up and in random order, the `[data-bar]`
 * elements inside the returned ref, once, when it scrolls into view. Does
 * nothing when the user prefers reduced motion.
 */
export function useGrowOnView() {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const container = ref.current;
		if (!container || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const bars = container.querySelectorAll('[data-bar]');
		gsap.set(bars, { scaleY: 0, transformOrigin: 'bottom' });

		// An observer, not a scroll position: the content above can change height (e.g. an open FAQ answer).
		const observer = new IntersectionObserver(
			entries => {
				if (!entries.some(entry => entry.isIntersecting)) return;
				observer.disconnect();
				gsap.to(bars, { scaleY: 1, duration: 0.9, ease: 'power3.out', stagger: { each: 0.04, from: 'random' } });
			},
			{ rootMargin: '0px 0px -5% 0px' }
		);
		observer.observe(container);

		return () => {
			observer.disconnect();
			gsap.killTweensOf(bars);
			gsap.set(bars, { clearProps: 'transform,transformOrigin' });
		};
	}, []);

	return ref;
}
