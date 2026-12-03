import { buttonVariants } from '@templr/ui/components/button';
import { ArrowLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { AFTER_SIGN_IN_PATH } from '@/features/auth/paths';
import { Logo, LogoMark } from '@/features/brand/logo';
import { getT } from '@/lib/i18n';
import { ThemeProvider } from '@/lib/theme/theme-provider';

/**
 * Billing is a full page of its own, outside the dashboard: no sidebar, only
 * the logo and the way back. The proxy keeps it behind sign-in, and the page
 * validates the session again on the server.
 */
export default async function BillingLayout({ children }: LayoutProps<'/[lang]/billing'>) {
	const t = await getT();
	return (
		<ThemeProvider>
			<header className='sticky top-0 z-10 border-b bg-background/80 backdrop-blur'>
				<div className='mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 md:px-8'>
					<Link className='flex items-center gap-2' href={AFTER_SIGN_IN_PATH}>
						<LogoMark />
						<Logo />
					</Link>
					<Link className={buttonVariants({ size: 'sm', variant: 'ghost' })} href={AFTER_SIGN_IN_PATH}>
						<ArrowLeftIcon />
						{t('billing.back')}
					</Link>
				</div>
			</header>
			<main className='flex flex-1 flex-col'>{children}</main>
		</ThemeProvider>
	);
}
