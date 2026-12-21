/** Pushes an event to the `dataLayer`; the container processes it once it loads. */
function sendGTMEvent(data: Readonly<Record<string, string | undefined>>): void {
	// `Window.dataLayer` is declared by @c15t/integrations; the queue may not exist before the container loads.
	window.dataLayer = window.dataLayer ?? [];
	window.dataLayer.push(data);
}

/**
 * The events the landing page sends to the `dataLayer` of Google Tag Manager.
 * Every one is sent only after the visitor allows analytics.
 *
 * - `cta_click`: a click on a call to action. `cta_id` names it (`hero_start`, `pricing_pro`...) and `cta_section` is the section it sits in.
 * - `section_view`: the first time a section of the page is on screen. `section_id` is its anchor (`pricing`, `faq`...), or `hero` and `cta`.
 */
export type TrackedEvent = 'cta_click' | 'section_view';

/** The section a call to action sits in: its anchor, `hero` or `cta`; `footer` and `navbar` for the rest. */
function sectionOf(element: HTMLElement): string {
	const section = element.closest<HTMLElement>('section[id], section[data-section]');
	if (section) return section.id || section.dataset.section || 'unknown';
	return element.closest('footer') ? 'footer' : 'navbar';
}

/** Sends a `cta_click` for an element with `data-track`. */
export function trackClick(element: HTMLElement): void {
	const event: TrackedEvent = 'cta_click';
	sendGTMEvent({ event, cta_id: element.dataset.track, cta_section: sectionOf(element), link_url: element.getAttribute('href') ?? undefined });
}

/** Sends a `section_view` the first time a section is on screen. */
export function trackSectionView(sectionId: string): void {
	const event: TrackedEvent = 'section_view';
	sendGTMEvent({ event, section_id: sectionId });
}
