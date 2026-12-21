import { ConsentDialogLink } from 'c15t/next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { Logo } from '@/components/logo';
import { TextLink } from '@/components/text-link';
import { getLocale, getT } from '@/lib/i18n';
import { AUTHOR_URL } from '@/lib/site';
import { footerColumns } from '../links';
import { ColorBars } from './color-bars';
import { LanguageSwitch } from './language-switch';

/**
 * The footer of the landing page: the logo and description, the Product,
 * Developers and Legal link columns, a row of color bars and a bottom bar with the copyright,
 * the author credit and the language switch.
 */
export async function Footer() {
	const [locale, t] = await Promise.all([getLocale(), getT()]);

	return (
		<footer className='border-t border-line'>
			<Container>
				<div className='grid gap-8 py-14 md:grid-cols-[1.6fr_repeat(3,1fr)]'>
					<div>
						<Link href='/' aria-label={t('landing.navbar.home')}>
							<Logo />
						</Link>
						<p className='mt-3.5 max-w-[300px] text-sm text-ink-soft'>{t('landing.footer.description')}</p>
					</div>
					{footerColumns(locale).map(column => (
						<div key={column.heading}>
							<h2 className='mb-3.5 font-mono text-[11px] uppercase tracking-[0.06em] text-muted'>{t(`landing.footer.${column.heading}`)}</h2>
							<ul className='grid gap-[9px] text-sm text-ink-soft'>
								{column.links.map(link => (
									<li key={link.label}>
										<TextLink href={link.href}>{t(`landing.footer.${link.label}`)}</TextLink>
									</li>
								))}
							</ul>
						</div>
					))}
				</div>
				<ColorBars />
				<div className='flex flex-wrap justify-between gap-5 pt-[18px] pb-10 font-mono text-[11.5px] text-muted'>
					<span>{t('landing.footer.copyright', { year: new Date().getFullYear() })}</span>
					<span className='inline-flex flex-wrap items-center gap-5'>
						<span>
							{t('landing.footer.createdBy')}{' '}
							<TextLink href={AUTHOR_URL} className='text-ink-soft'>
								Sebastian Urdanegui
							</TextLink>
						</span>
						<ConsentDialogLink className='transition-colors duration-200 hover:text-ink'>{t('landing.footer.cookiePreferences')}</ConsentDialogLink>
						<LanguageSwitch current={locale} label={t('landing.footer.language')} />
					</span>
				</div>
			</Container>
		</footer>
	);
}
