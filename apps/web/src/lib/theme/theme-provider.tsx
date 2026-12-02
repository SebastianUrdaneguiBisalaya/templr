'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';

interface ThemeProviderProps {
	readonly children: ReactNode;
	/** A theme that replaces the user's choice, e.g. `dark` on the auth and legal pages. */
	readonly forcedTheme?: 'dark';
}

/**
 * The app theme: follows the user's choice (system by default), unless the
 * section forces one. Each section layout renders it, not the root layout, so
 * the theme never depends on the URL, which would block prerendering. Forcing
 * it here, not with a wrapper class, also turns portals such as toasts dark,
 * without a flash on load.
 */
export function ThemeProvider({ children, forcedTheme }: ThemeProviderProps) {
	return (
		<NextThemesProvider attribute='class' defaultTheme='system' disableTransitionOnChange enableSystem forcedTheme={forcedTheme}>
			{children}
		</NextThemesProvider>
	);
}
