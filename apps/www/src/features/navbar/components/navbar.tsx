import Link from 'next/link';
import { ButtonLink } from '@/components/button-link';
import { Container } from '@/components/container';
import { Logo } from '@/components/logo';
import { getLocale, getT } from '@/lib/i18n';
import { navbarLinks, SIGN_IN_URL, SIGN_UP_URL } from '../links';
import { StickyHeader } from './sticky-header';

/**
 * The navbar of the landing page: the logo, the links to the sections and the
 * docs (hidden below 960px), and the sign-in and sign-up calls to action.
 */
export async function Navbar() {
	const [locale, t] = await Promise.all([getLocale(), getT()]);

	return (
		<StickyHeader>
			<Container className='flex h-16 items-center gap-7'>
				<Link href='/' aria-label={t('landing.navbar.home')}>
					<Logo />
				</Link>
				<nav aria-label={t('landing.navbar.label')} className='hidden min-[961px]:block'>
					<ul className='flex gap-6 text-sm text-ink-soft'>
						{navbarLinks(locale).map(link => (
							<li key={link.label}>
								<Link href={link.href} className='transition-colors hover:text-ink'>
									{t(`landing.navbar.${link.label}`)}
								</Link>
							</li>
						))}
					</ul>
				</nav>
				<div className='ml-auto flex items-center gap-3'>
					<Link href={SIGN_IN_URL} className='text-sm text-ink-soft transition-colors hover:text-ink'>
						{t('landing.navbar.signIn')}
					</Link>
					<ButtonLink href={SIGN_UP_URL} size='sm'>
						{t('landing.navbar.startFree')}
					</ButtonLink>
				</div>
			</Container>
		</StickyHeader>
	);
}
