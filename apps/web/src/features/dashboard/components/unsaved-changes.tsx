'use client';

import { useTranslation } from '@templr/i18n/react';
import { toast } from '@templr/ui/components/toast';
import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef } from 'react';

/** Toast id of the warning, so repeated attempts replace it instead of stacking. */
const WARNING_TOAST_ID = 'unsaved-changes';

interface UnsavedChangesState {
	/** Navigates within the app, unless a page has unsaved changes: then it warns instead. */
	readonly navigate: (href: string) => void;
	/** Marks whether the current page has unsaved changes. */
	readonly setDirty: (dirty: boolean) => void;
}

const UnsavedChangesContext = createContext<UnsavedChangesState | null>(null);

/** Whether a click on a link would navigate the current tab within the app. */
function inAppNavigation(event: MouseEvent): URL | null {
	if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
	if (!(event.target instanceof Element)) return null;
	const anchor = event.target.closest('a[href]');
	if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return null;
	const url = new URL(anchor.href, window.location.href);
	if (url.origin !== window.location.origin) return null;
	// Same page, e.g. a `#hash` link: nothing is lost.
	if (url.pathname === window.location.pathname && url.search === window.location.search) return null;
	return url;
}

/**
 * Keeps a page's unsaved changes from being lost. While a page reports
 * changes (`useUnsavedChanges`), reloading or closing the tab shows the
 * browser's confirmation, and moving to another page of the app (links and
 * {@link useGuardedNavigate}) is stopped with a toast that offers to leave
 * anyway. Rendered once by the dashboard shell.
 */
export function UnsavedChangesProvider({ children }: { readonly children: ReactNode }) {
	const { t } = useTranslation();
	const router = useRouter();
	const dirty = useRef(false);

	const warn = useCallback(
		(href: string) => {
			toast.add({
				actionProps: {
					children: t('dashboard.unsavedChanges.leave'),
					onClick: () => {
						dirty.current = false;
						toast.close(WARNING_TOAST_ID);
						router.push(href);
					},
				},
				description: t('dashboard.unsavedChanges.description'),
				id: WARNING_TOAST_ID,
				title: t('dashboard.unsavedChanges.title'),
				type: 'warning',
			});
		},
		[router, t]
	);

	useEffect(() => {
		const onBeforeUnload = (event: BeforeUnloadEvent) => {
			if (dirty.current) event.preventDefault();
		};
		// Capture on window runs before the link's own handler, so the navigation never starts.
		const onClick = (event: MouseEvent) => {
			if (!dirty.current) return;
			const url = inAppNavigation(event);
			if (!url) return;
			event.preventDefault();
			event.stopPropagation();
			warn(`${url.pathname}${url.search}${url.hash}`);
		};
		window.addEventListener('beforeunload', onBeforeUnload);
		window.addEventListener('click', onClick, true);
		return () => {
			window.removeEventListener('beforeunload', onBeforeUnload);
			window.removeEventListener('click', onClick, true);
		};
	}, [warn]);

	const state = useMemo<UnsavedChangesState>(
		() => ({
			navigate: href => {
				if (dirty.current) warn(href);
				else router.push(href);
			},
			setDirty: value => {
				dirty.current = value;
			},
		}),
		[router, warn]
	);

	return <UnsavedChangesContext value={state}>{children}</UnsavedChangesContext>;
}

function useUnsavedChangesState(): UnsavedChangesState {
	const state = useContext(UnsavedChangesContext);
	if (state === null) throw new Error('Unsaved changes hooks must be used inside UnsavedChangesProvider (the dashboard shell).');
	return state;
}

/**
 * Reports whether the page has unsaved changes; they are guarded while
 * `dirty` is true and the page is mounted.
 *
 * @param dirty - Whether there are unsaved changes.
 */
export function useUnsavedChanges(dirty: boolean): void {
	const { setDirty } = useUnsavedChangesState();
	useEffect(() => {
		setDirty(dirty);
		return () => setDirty(false);
	}, [dirty, setDirty]);
}

/** Navigates within the app like `router.push`, but warns first when the page has unsaved changes. */
export function useGuardedNavigate(): (href: string) => void {
	return useUnsavedChangesState().navigate;
}
