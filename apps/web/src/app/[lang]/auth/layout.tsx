/** Centers every auth page and shows the product name above it. */
export default function AuthLayout({ children }: LayoutProps<'/[lang]/auth'>) {
	return (
		<main className='flex flex-1 flex-col items-center justify-center gap-6 px-4 py-12'>
			<span className='font-mono text-sm font-medium tracking-tight'>Templr</span>
			{children}
		</main>
	);
}
