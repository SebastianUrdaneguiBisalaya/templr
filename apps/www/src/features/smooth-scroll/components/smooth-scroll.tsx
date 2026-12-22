'use client';

import { gsap } from 'gsap';
import { ScrollSmoother } from 'gsap/ScrollSmoother';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type ReactNode, useLayoutEffect, useRef } from 'react';

/** Seconds the content takes to catch up with the scroll position. */
const SMOOTH_SECONDS = 1;

/** Where an anchor lands: below the fixed navbar. */
const ANCHOR_POSITION = 'top 64px';

/** The element an anchor of this page points to, or `null` for any other link. */
function anchorTarget(url: URL): HTMLElement | null {
	const samePage = url.origin === window.location.origin && url.pathname.replace(/\/$/, '') === window.location.pathname.replace(/\/$/, '');
	return samePage && url.hash ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
}

/**
 * Smooth scrolling with GSAP `ScrollSmoother`, including the jumps to the
 * sections of the page. People who prefer reduced motion keep the native
 * scroll. Anything fixed or sticky must stay outside of it.
 */
export function SmoothScroll({ children }: { readonly children: ReactNode }) {
	const wrapper = useRef<HTMLDivElement>(null);
	const content = useRef<HTMLDivElement>(null);

	// A layout effect: the smoother must exist before the sections create their scroll triggers.
	useLayoutEffect(() => {
		gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
		const media = gsap.matchMedia();
		media.add('(prefers-reduced-motion: no-preference)', () => {
			const smoother = ScrollSmoother.create({ content: content.current, smooth: SMOOTH_SECONDS, wrapper: wrapper.current });
			const initial = anchorTarget(new URL(window.location.href));
			if (initial) smoother.scrollTo(initial, false, ANCHOR_POSITION);

			function scrollToAnchor(event: MouseEvent) {
				if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
				const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
				if (!(link instanceof HTMLAnchorElement) || link.target === '_blank') return;
				const url = new URL(link.href);
				const target = anchorTarget(url);
				if (!target) return;
				event.preventDefault();
				window.history.pushState(null, '', url.hash);
				smoother.scrollTo(target, true, ANCHOR_POSITION);
			}

			// Capture on the window, so the router of `next/link` sees the click as handled.
			window.addEventListener('click', scrollToAnchor, true);
			return () => {
				window.removeEventListener('click', scrollToAnchor, true);
				smoother.kill();
			};
		});
		return () => media.revert();
	}, []);

	return (
		<div ref={wrapper}>
			<div ref={content}>{children}</div>
		</div>
	);
}
