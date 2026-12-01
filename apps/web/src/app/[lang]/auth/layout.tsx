/** Centers every auth page, with the product name fixed at the top left. */
export default function AuthLayout({ children }: LayoutProps<'/[lang]/auth'>) {
	return (
		<main className='flex flex-1 flex-col items-center justify-center px-4 py-24'>
			<span className='fixed top-6 left-6 font-mono text-2xl font-medium tracking-tight'>Templr</span>
			{children}
		</main>
	);
}
