'use client';

import { createContext, type ReactNode, useContext, useState } from 'react';
import { createPortal } from 'react-dom';

interface PageActionsState {
	readonly setSlot: (slot: HTMLElement | null) => void;
	/** The element of the breadcrumb row that holds the actions, once mounted. */
	readonly slot: HTMLElement | null;
}

const PageActionsContext = createContext<PageActionsState>({
	setSlot: () => {
		// No provider: nowhere to render.
	},
	slot: null,
});

/** Shares the breadcrumb row's actions slot between the header and the page. */
export function PageActionsProvider({ children }: { readonly children: ReactNode }) {
	const [slot, setSlot] = useState<HTMLElement | null>(null);
	return <PageActionsContext value={{ setSlot, slot }}>{children}</PageActionsContext>;
}

/** Where the page's actions render: the right end of the breadcrumb row (`PageHeader`). */
export function PageActionsSlot() {
	const { setSlot } = useContext(PageActionsContext);
	return <div className='flex shrink-0 items-center gap-3' ref={setSlot} />;
}

/**
 * Renders the page's actions (e.g. the editor's Save and Publish) on the
 * breadcrumb row, at its right end, instead of a row of their own. Renders
 * nothing until the row is mounted.
 */
export function PageActions({ children }: { readonly children: ReactNode }) {
	const { slot } = useContext(PageActionsContext);
	return slot ? createPortal(children, slot) : null;
}
