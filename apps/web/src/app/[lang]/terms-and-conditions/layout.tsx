import { ThemeProvider } from '@/lib/theme/theme-provider';

/** Legal pages are always dark. */
export default function LegalLayout({ children }: LayoutProps<'/[lang]/terms-and-conditions'>) {
	return <ThemeProvider forcedTheme='dark'>{children}</ThemeProvider>;
}
