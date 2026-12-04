'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef } from 'react';

/**
 * The line that joins the step numbers on wide screens. It fills from left to
 * right as the section scrolls; with reduced motion it is already full.
 */
export function StepRail() {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const line = ref.current;
		if (!line || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		gsap.registerPlugin(ScrollTrigger);
		const context = gsap.context(() => {
			gsap.fromTo(line, { scaleX: 0 }, { ease: 'none', scaleX: 1, scrollTrigger: { end: 'top 25%', scrub: 0.6, start: 'top 75%', trigger: line } });
		});
		return () => context.revert();
	}, []);

	return (
		<div aria-hidden className='absolute top-16 right-7 left-7 hidden h-px bg-line-strong md:block'>
			<div ref={ref} className='h-full origin-left bg-ink' />
		</div>
	);
}
