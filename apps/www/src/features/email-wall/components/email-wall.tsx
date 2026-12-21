'use client';

import { gsap } from 'gsap';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EmailCard } from './email-card';

/** Enough columns to cover a very wide screen; the ones that do not fit are cut at both sides. */
const COLUMNS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

/** The cards in each column, before it repeats. */
const ROWS = ['one', 'two', 'three', 'four'] as const;

/** The first rows of each column that load right away; the rest wait until they near the screen. */
const EAGER_ROWS = 2;

/** The two copies of a column, one after the other, so that it loops without a jump. */
const COPIES = ['first', 'second'] as const;

/** Seconds the first column takes to loop; each of the next ones is a bit slower. */
const LOOP_SECONDS = 60;

interface EmailWallProps {
	/** The URLs of the emails, repeated to fill the wall; with none, the cards are empty. */
	readonly emails: readonly string[];
}

/**
 * The wall of emails: columns drifting in alternating directions, which stop
 * under the pointer. With reduced motion they stay still.
 */
export function EmailWall({ emails }: EmailWallProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [heights, setHeights] = useState<Readonly<Record<string, number>>>({});
	const measured = useCallback((src: string, height: number) => {
		setHeights(current => (current[src] === height ? current : { ...current, [src]: height }));
	}, []);

	useEffect(() => {
		const wall = ref.current;
		if (!wall || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const tweens: gsap.core.Tween[] = [];
		const context = gsap.context(() => {
			wall.querySelectorAll('[data-column]').forEach((column, index) => {
				const up = index % 2 === 0;
				tweens.push(gsap.fromTo(column, { yPercent: up ? 0 : -50 }, { duration: LOOP_SECONDS + index * 6, ease: 'none', repeat: -1, yPercent: up ? -50 : 0 }));
			});
		}, wall);
		const pause = () => {
			for (const tween of tweens) tween.pause();
		};
		const resume = () => {
			for (const tween of tweens) tween.resume();
		};
		wall.addEventListener('pointerenter', pause);
		wall.addEventListener('pointerleave', resume);
		return () => {
			wall.removeEventListener('pointerenter', pause);
			wall.removeEventListener('pointerleave', resume);
			context.revert();
		};
	}, []);

	return (
		<div className='h-[640px] overflow-hidden bg-ink md:h-[880px]' ref={ref}>
			{/* `inert`: pictures of emails, not something to use. */}
			<div aria-hidden className='flex justify-center gap-3.5 select-none' inert>
				{COLUMNS.map((column, columnIndex) => (
					<div className='w-[300px] shrink-0' key={column}>
						<div data-column>
							{COPIES.map(copy =>
								ROWS.map((name, row) => {
									// The emails come already shuffled: each column takes the next ones.
									const email = emails[(columnIndex * ROWS.length + row) % emails.length];
									return (
										<div className='pb-3.5' key={`${copy}-${name}`}>
											{/* Both copies share the measured height, so the loop has no jump; only the first rows load right away. */}
											<EmailCard eager={copy === 'first' && row < EAGER_ROWS} height={email ? heights[email] : undefined} onMeasure={measured} src={email} />
										</div>
									);
								})
							)}
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
