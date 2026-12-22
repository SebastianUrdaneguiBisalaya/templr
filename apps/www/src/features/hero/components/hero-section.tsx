import { ButtonLink } from '@/components/button-link';
import { Container } from '@/components/container';
import { getLocale, getT } from '@/lib/i18n';
import { docsUrl, SIGN_IN_URL, WAITLIST_PATH } from '@/lib/site';

/** The opening section of the landing page: the title, a short text and the two calls to action, centered. */
export async function HeroSection() {
	const t = await getT();
	const locale = await getLocale();

	return (
		<section data-section='hero' className='pt-[88px] text-center'>
			<Container>
				<h1 className='mx-auto max-w-[12ch] text-[clamp(44px,7.4vw,92px)] leading-[0.98] font-medium tracking-[-0.045em]'>
					<span className='block'>{t('landing.hero.title')}</span>
					<span className='block'>{t('landing.hero.titleSecond')}</span>
				</h1>
				<p className='mx-auto mt-[26px] max-w-[540px] text-lg leading-[1.55] text-ink-soft'>{t('landing.hero.description')}</p>
				<div className='mt-8 flex flex-wrap justify-center gap-2.5'>
					<ButtonLink href={SIGN_IN_URL ?? WAITLIST_PATH} track={SIGN_IN_URL ? 'hero_start' : 'hero_waitlist'}>
						{SIGN_IN_URL ? t('landing.hero.start') : t('landing.waitlist.cta')}
					</ButtonLink>
					<ButtonLink href={docsUrl(locale)} variant='ghost' track='hero_docs'>
						{t('landing.hero.api')}
					</ButtonLink>
				</div>
			</Container>
		</section>
	);
}
