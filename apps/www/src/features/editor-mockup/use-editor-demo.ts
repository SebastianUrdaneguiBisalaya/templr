'use client';

import { gsap } from 'gsap';
import { useLayoutEffect, useRef, useState } from 'react';

/** The texts the demo types, in the order it writes them. */
export type DemoTextKey = 'brand' | 'heading' | 'body';

/** What the demo shows at one moment, besides the elements GSAP moves itself. */
export interface DemoFrame {
	/** Where the drag handle is. */
	readonly handle: 'heading' | 'stats' | 'slot' | null;
	/** What is typed in the empty line; the `/` menu is open while it is not empty. */
	readonly slash: string;
	/** Whether the heading is complete, which shows its variable. */
	readonly variable: boolean;
	/** How many characters of each text are written. */
	readonly written: Readonly<Record<DemoTextKey, number>>;
}

const EMPTY: DemoFrame = { handle: null, slash: '', variable: false, written: { body: 0, brand: 0, heading: 0 } };

/** Seconds each typed character takes. */
const CHARACTER_SECONDS = { body: 0.016, brand: 0.09, heading: 0.04 } as const;

/** The keys typed in the `/` menu, to find the stats section. */
const SLASH_KEYS = ['/', '/s', '/st', '/sta'] as const;

/** Room the `/` menu needs below the empty line, in pixels. */
const MENU_HEIGHT = 220;

/**
 * The editor demo, a GSAP loop that builds the email from top to bottom: it
 * reveals the image and the button, writes the texts one character at a time,
 * and inserts the stats section with the `/` menu. With reduced motion it
 * shows the email already written.
 *
 * Inside `ref`, GSAP moves the elements marked `data-demo`: `canvas`, `email`,
 * `slot`, `image`, `button`, `footer`, `stats` and `stat`.
 *
 * @param lengths - The length of each typed text.
 */
export function useEditorDemo(lengths: Readonly<Record<DemoTextKey, number>>) {
	const ref = useRef<HTMLDivElement>(null);
	const [frame, setFrame] = useState<DemoFrame>(EMPTY);
	const { body, brand, heading } = lengths;

	useLayoutEffect(() => {
		const root = ref.current;
		if (!root) return;
		const written = { body, brand, heading };
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			setFrame({ ...EMPTY, handle: 'heading', variable: true, written });
			return;
		}

		const find = (name: string) => root.querySelector<HTMLElement>(`[data-demo="${name}"]`);
		const canvas = find('canvas');
		const email = find('email');
		const slot = find('slot');
		const stats = find('stats');
		if (!canvas || !email || !slot || !stats) return;

		const update = (changes: Partial<DemoFrame>) => setFrame(current => ({ ...current, ...changes }));
		/** How far the canvas scrolls up so that `bottom`, a position in the email, is in view. */
		const scrollTo = (bottom: number) => Math.min(0, canvas.clientHeight - 48 - bottom);

		const context = gsap.context(() => {
			const timeline = gsap.timeline({ repeat: -1, repeatDelay: 0.4, repeatRefresh: true });

			/** Writes one text, one character at a time. */
			const write = (key: DemoTextKey) => {
				const progress = { characters: 0 };
				timeline.fromTo(
					progress,
					{ characters: 0 },
					{
						characters: written[key],
						duration: written[key] * CHARACTER_SECONDS[key],
						ease: 'none',
						immediateRender: false,
						onUpdate: () => {
							const characters = Math.round(progress.characters);
							setFrame(current => (current.written[key] === characters ? current : { ...current, written: { ...current.written, [key]: characters } }));
						},
					},
					'+=0.15'
				);
			};

			/** Uncovers an element from its top to its bottom. */
			const reveal = (name: string) => {
				timeline.fromTo(
					`[data-demo="${name}"]`,
					{ autoAlpha: 0, clipPath: 'inset(0% 0% 100% 0%)', y: -16 },
					{ autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'power3.out', y: 0 }
				);
			};

			gsap.set('[data-demo="image"], [data-demo="button"], [data-demo="footer"]', { autoAlpha: 0 });
			gsap.set(stats, { autoAlpha: 0, height: 0 });

			timeline.call(() => setFrame(EMPTY));
			timeline.set(email, { autoAlpha: 1, y: 0 });
			timeline.set('[data-demo="image"], [data-demo="button"], [data-demo="footer"]', { autoAlpha: 0 });
			timeline.set(stats, { autoAlpha: 0, height: 0 });

			// The texts are white: the photo behind them goes first.
			reveal('image');
			write('brand');
			timeline.call(() => update({ handle: 'heading' }));
			write('heading');
			timeline.call(() => update({ variable: true }));
			write('body');
			reveal('button');
			reveal('footer');

			timeline.call(() => update({ handle: 'slot' }), [], '+=0.4');
			timeline.to(email, { duration: 0.5, ease: 'power2.inOut', y: () => scrollTo(slot.offsetTop + slot.offsetHeight + MENU_HEIGHT) });
			for (const slash of SLASH_KEYS) timeline.call(() => update({ slash }), [], '+=0.2');
			timeline.call(() => update({ handle: 'stats', slash: '' }), [], '+=1.1');

			timeline.set(stats, { autoAlpha: 1 });
			timeline.to(stats, { duration: 0.9, ease: 'power3.inOut', height: 'auto' });
			timeline.fromTo('[data-demo="stat"]', { autoAlpha: 0, y: -24 }, { autoAlpha: 1, duration: 0.6, ease: 'power3.out', stagger: 0.15, y: 0 }, '<0.3');
			// The email is now taller than the canvas: it scrolls to its end, as the editor would.
			timeline.to(email, { duration: 0.8, ease: 'power2.inOut', y: () => scrollTo(email.offsetHeight - stats.offsetHeight + stats.scrollHeight) }, '<');

			timeline.to(email, { autoAlpha: 0, duration: 0.4 }, '+=3');
		}, root);

		return () => context.revert();
	}, [body, brand, heading]);

	return { frame, ref };
}
