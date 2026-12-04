'use client';

import { useEffect, useState } from 'react';

/** One moment of the demo. */
export interface DemoFrame {
	/** Where the drag handle is. */
	readonly handle: 'heading' | 'pricing' | 'slot';
	/** Whether the pricing section is in the email. */
	readonly pricing: boolean;
	/** What is typed in the empty line; the `/` menu is open while it is not empty. */
	readonly typed: string;
}

interface DemoStep extends DemoFrame {
	/** How long the frame stays, in milliseconds. */
	readonly duration: number;
}

const FIRST: DemoStep = { duration: 2200, handle: 'heading', pricing: false, typed: '' };

/** The loop: select a block, type `/pri`, insert the pricing section and start over. */
const STEPS: readonly DemoStep[] = [
	FIRST,
	{ duration: 900, handle: 'slot', pricing: false, typed: '' },
	{ duration: 900, handle: 'slot', pricing: false, typed: '/' },
	{ duration: 200, handle: 'slot', pricing: false, typed: '/p' },
	{ duration: 200, handle: 'slot', pricing: false, typed: '/pr' },
	{ duration: 1200, handle: 'slot', pricing: false, typed: '/pri' },
	{ duration: 3400, handle: 'pricing', pricing: true, typed: '' },
	{ duration: 900, handle: 'heading', pricing: false, typed: '' },
];

/** The current frame of the editor demo. It stays on the first one with reduced motion. */
export function useEditorDemo(): DemoFrame {
	const [index, setIndex] = useState(0);
	const step = STEPS[index] ?? FIRST;

	useEffect(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const timer = setTimeout(() => setIndex((index + 1) % STEPS.length), step.duration);
		return () => clearTimeout(timer);
	}, [index, step.duration]);

	return step;
}
