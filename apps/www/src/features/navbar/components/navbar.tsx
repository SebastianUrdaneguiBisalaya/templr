import Link from 'next/link';
import { ButtonLink } from '@/components/button-link';
import { Container } from '@/components/container';
import { Logo } from '@/components/logo';
import { getLocale, getT } from '@/lib/i18n';
import { SIGN_IN_URL, SIGN_UP_URL } from '@/lib/site';
import { navbarLinks } from '../links';
import { NavbarItem } from './navbar-item';
import { StickyHeader } from './sticky-header';

/**
 * The navbar of the landing page: the logo, the links to the sections and the
 * docs centered (hidden below 960px), and the sign-in and sign-up calls to action.
 */
export async function Navbar() {
	const [locale, t] = await Promise.all([getLocale(), getT()]);

	return (
		<StickyHeader>
			{/* Three columns: the links stay centered on the page whatever the width of the logo and the actions. */}
			<Container className='grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-7'>
				<Link href='/' aria-label={t('landing.navbar.home')} className='justify-self-start'>
					<Logo />
				</Link>
				<nav aria-label={t('landing.navbar.label')} className='hidden min-[961px]:block'>
					<ul className='flex gap-1'>
						{navbarLinks(locale).map(link => (
							<li key={link.label}>
								<NavbarItem href={link.href} label={t(`landing.navbar.${link.label}`)} />
							</li>
						))}
					</ul>
				</nav>
				<div className='col-start-3 flex items-center gap-2 justify-self-end'>
					<NavbarItem href={SIGN_IN_URL} label={t('landing.navbar.signIn')} />
					<ButtonLink href={SIGN_UP_URL} size='sm' track='navbar_sign_up'>
						{t('landing.navbar.getStarted')}
					</ButtonLink>
				</div>
			</Container>
		</StickyHeader>
	);
}
