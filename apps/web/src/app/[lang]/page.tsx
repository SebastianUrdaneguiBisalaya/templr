import { ThemeProvider } from '@/lib/theme/theme-provider';

/** The public landing page, in the user's theme. Empty for now: the content will be added later. */
export default function LandingPage() {
	return (
		<ThemeProvider>
			<main className='flex-1' />
		</ThemeProvider>
	);
}
