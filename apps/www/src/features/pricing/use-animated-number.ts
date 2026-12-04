'use client';

import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';

/**
 * Counts with GSAP from the shown value to `target` whenever it changes,
 * easing out over `duration` seconds, and returns the rounded value to show.
 * Jumps straight to `target` when the user prefers reduced motion.
 */
export function useAnimatedNumber(target: number, duration = 0.5): number {
	const [value, setValue] = useState(target);
	// The tweened object: it keeps the shown value between changes, so a new target starts from where the count is.
	const counter = useRef({ value: target });

	useEffect(() => {
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const tween = gsap.to(counter.current, {
			value: target,
			duration: reduced ? 0 : duration,
			ease: 'power2.out',
			overwrite: true,
			onUpdate: () => setValue(counter.current.value),
		});
		return () => {
			tween.kill();
		};
	}, [target, duration]);

	return Math.round(value);
}
