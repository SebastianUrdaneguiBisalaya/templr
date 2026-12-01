'use client';

import { usePathname } from 'next/navigation';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';
import { isAuthPath } from '@/features/auth/paths';

interface ThemeProviderProps {
	readonly children: ReactNode;
}

/**
 * The app theme: follows the user's choice (system by default), except the
 * auth pages, which are always dark. Forcing it here, not with a wrapper class,
 * also turns portals such as toasts dark, without a flash on load.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
	const pathname = usePathname();
	return (
		<NextThemesProvider attribute='class' defaultTheme='system' disableTransitionOnChange enableSystem forcedTheme={isAuthPath(pathname) ? 'dark' : undefined}>
			{children}
		</NextThemesProvider>
	);
}
