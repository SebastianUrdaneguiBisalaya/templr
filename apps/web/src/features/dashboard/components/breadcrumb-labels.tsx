'use client';

import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

interface BreadcrumbTitleState {
	readonly setTitle: (title: string | undefined) => void;
	readonly title: string | undefined;
}

const BreadcrumbTitleContext = createContext<BreadcrumbTitleState>({
	setTitle: () => {
		// No provider: nothing to update.
	},
	title: undefined,
});

/** Holds the label of the last breadcrumb, set by the page (e.g. a template's name instead of its id). */
export function BreadcrumbTitleProvider({ children }: { readonly children: ReactNode }) {
	const [title, setTitle] = useState<string | undefined>(undefined);
	return <BreadcrumbTitleContext value={{ setTitle, title }}>{children}</BreadcrumbTitleContext>;
}

/** The label a page set for the last breadcrumb, if any. */
export function useBreadcrumbTitle(): string | undefined {
	return useContext(BreadcrumbTitleContext).title;
}

/** Renders nothing; shows `title` as the last breadcrumb while the page is mounted. */
export function BreadcrumbTitle({ title }: { readonly title: string }) {
	const { setTitle } = useContext(BreadcrumbTitleContext);
	useEffect(() => {
		setTitle(title);
		return () => setTitle(undefined);
	}, [setTitle, title]);
	return null;
}
