'use client';

import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

/** Labels of URL segments: a text or element (e.g. an editable name) replaces the segment, `null` hides its breadcrumb. */
export type BreadcrumbLabelMap = Readonly<Record<string, ReactNode>>;

interface BreadcrumbLabelsState {
	readonly labels: BreadcrumbLabelMap;
	readonly setLabels: (labels: BreadcrumbLabelMap) => void;
}

const EMPTY: BreadcrumbLabelMap = {};

const BreadcrumbLabelsContext = createContext<BreadcrumbLabelsState>({
	labels: EMPTY,
	setLabels: () => {
		// No provider: nothing to update.
	},
});

/** Holds the breadcrumb labels the current page set (e.g. a template's name instead of its id). */
export function BreadcrumbLabelsProvider({ children }: { readonly children: ReactNode }) {
	const [labels, setLabels] = useState<BreadcrumbLabelMap>(EMPTY);
	return <BreadcrumbLabelsContext value={{ labels, setLabels }}>{children}</BreadcrumbLabelsContext>;
}

/** The breadcrumb labels the current page set. */
export function useBreadcrumbLabels(): BreadcrumbLabelMap {
	return useContext(BreadcrumbLabelsContext).labels;
}

/**
 * Renders nothing; while the page is mounted, labels its URL segments in the
 * breadcrumbs, e.g. `{ [templateId]: 'Welcome', versions: null, '3': 'v3' }`.
 */
export function BreadcrumbLabels({ labels }: { readonly labels: BreadcrumbLabelMap }) {
	const { setLabels } = useContext(BreadcrumbLabelsContext);
	useEffect(() => {
		setLabels(labels);
		return () => setLabels(EMPTY);
	}, [labels, setLabels]);
	return null;
}
