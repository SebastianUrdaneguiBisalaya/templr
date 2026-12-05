import { Logo } from '@/features/brand/logo';
import { ThemeProvider } from '@/lib/theme/theme-provider';

/**
 * The OAuth pages MCP clients send the user to, laid out like the auth
 * pages: centered, always dark, with the product name at the top left. The
 * proxy keeps them behind sign-in.
 */
export default function OAuthLayout({ children }: LayoutProps<'/[lang]/oauth'>) {
	return (
		<ThemeProvider forcedTheme='dark'>
			<main className='flex flex-1 flex-col items-center justify-center px-4 py-24'>
				<Logo className='fixed top-6 left-6' />
				{children}
			</main>
		</ThemeProvider>
	);
}
