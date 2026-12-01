import { Logo } from '@/features/brand/logo';

/** Centers every auth page, with the product name fixed at the top left. */
export default function AuthLayout({ children }: LayoutProps<'/[lang]/auth'>) {
	return (
		<main className='flex flex-1 flex-col items-center justify-center px-4 py-24'>
			<Logo className='fixed top-6 left-6' />
			{children}
		</main>
	);
}
