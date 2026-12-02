import { ThemeProvider } from '@/lib/theme/theme-provider';

/** Legal pages are always dark. */
export default function LegalLayout({ children }: LayoutProps<'/[lang]/privacy-policy'>) {
	return <ThemeProvider forcedTheme='dark'>{children}</ThemeProvider>;
}
