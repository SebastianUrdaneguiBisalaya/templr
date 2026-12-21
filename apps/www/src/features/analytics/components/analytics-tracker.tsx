'use client';

import { useConsent } from 'c15t/next';
import { useEffect } from 'react';
import { trackClick, trackSectionView } from '../track';

/** The sections of the landing page whose views are tracked: the ones with an `id`, plus the hero and the closing call to action (`data-section`). */
const SECTIONS = '[data-landing] section[id], [data-landing] section[data-section]';

/** The share of a section that must be on screen to count as viewed. */
const VIEW_THRESHOLD = 0.35;

/**
 * Sends the behavior of the landing page to Google Tag Manager: the clicks on
 * the elements with `data-track` and the first view of each section. It
 * renders nothing and does nothing until the visitor allows analytics.
 */
export function AnalyticsTracker() {
	const allowed = useConsent('measurement');

	useEffect(() => {
		if (!allowed) return;

		const onClick = (event: MouseEvent) => {
			if (!(event.target instanceof Element)) return;
			const element = event.target.closest<HTMLElement>('[data-track]');
			if (element?.dataset.track) trackClick(element);
		};
		document.addEventListener('click', onClick);

		const viewed = new Set<string>();
		const observer = new IntersectionObserver(
			entries => {
				for (const entry of entries) {
					if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue;
					const id = entry.target.id || entry.target.dataset.section;
					if (!id || viewed.has(id)) continue;
					viewed.add(id);
					observer.unobserve(entry.target);
					trackSectionView(id);
				}
			},
			{ threshold: VIEW_THRESHOLD }
		);
		for (const section of document.querySelectorAll(SECTIONS)) observer.observe(section);

		return () => {
			document.removeEventListener('click', onClick);
			observer.disconnect();
		};
	}, [allowed]);

	return null;
}
