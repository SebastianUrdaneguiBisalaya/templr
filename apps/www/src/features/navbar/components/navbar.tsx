import Link from 'next/link';
import { ButtonLink } from '@/components/button-link';
import { Container } from '@/components/container';
import { Logo } from '@/components/logo';
import { getLocale, getT } from '@/lib/i18n';
import { SIGN_IN_URL, SIGN_UP_URL, WAITLIST_PATH } from '@/lib/site';
import { navbarLinks } from '../links';
import { NavbarItem } from './navbar-item';
import { StickyHeader } from './sticky-header';

/**
 * The navbar of the landing page: the logo, the links to the sections and the
 * docs centered (hidden below 960px), and the sign-in and sign-up calls to action
 * (the waitlist while there is no app).
 */
export async function Navbar({ fixed = false }: { /** Fixed instead of sticky, for the page with smooth scroll. */ readonly fixed?: boolean }) {
	const [locale, t] = await Promise.all([getLocale(), getT()]);

	return (
		<StickyHeader fixed={fixed}>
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
					{SIGN_IN_URL && <NavbarItem href={SIGN_IN_URL} label={t('landing.navbar.signIn')} />}
					<ButtonLink href={SIGN_UP_URL ?? WAITLIST_PATH} size='sm' track={SIGN_UP_URL ? 'navbar_sign_up' : 'navbar_waitlist'}>
						{SIGN_UP_URL ? t('landing.navbar.getStarted') : t('landing.waitlist.cta')}
					</ButtonLink>
				</div>
			</Container>
		</StickyHeader>
	);
}
