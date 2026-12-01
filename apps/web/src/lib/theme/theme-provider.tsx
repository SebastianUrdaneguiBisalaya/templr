'use client';

import { usePathname } from 'next/navigation';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { isAlwaysDarkPath } from './always-dark';

interface ThemeProviderProps {
	readonly children: ReactNode;
}

/**
 * The app theme: follows the user's choice (system by default), except the
 * auth and legal pages, which are always dark (`always-dark.ts`). Forcing it here, not with a wrapper class,
 * also turns portals such as toasts dark, without a flash on load.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
	const pathname = usePathname();
	return (
		<NextThemesProvider attribute='class' defaultTheme='system' disableTransitionOnChange enableSystem forcedTheme={isAlwaysDarkPath(pathname) ? 'dark' : undefined}>
			{children}
		</NextThemesProvider>
	);
}
