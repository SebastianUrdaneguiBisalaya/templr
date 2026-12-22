import { ButtonLink } from '@/components/button-link';
import { Container } from '@/components/container';
import { getLocale, getT } from '@/lib/i18n';
import { APP_URL, docsUrl, SELF_HOSTING_DOCS_PATH, WAITLIST_PATH } from '@/lib/site';

/**
 * The closing call to action of the landing page, with one action per way of
 * using Templr: the cloud plans or self-hosting.
 */
export async function CtaSection() {
	const t = await getT();
	const locale = await getLocale();

	return (
		<section data-section='cta' className='py-32'>
			<Container>
				<div className='grid overflow-hidden rounded-[22px] border border-line-strong md:grid-cols-[1.4fr_1fr]'>
					<div className='bg-mint px-6 py-12 md:px-12 md:py-[72px]'>
						<h2 className='text-[clamp(40px,5.6vw,72px)] leading-[0.95] font-medium tracking-[-0.055em]'>
							{t('landing.cta.title')}
							<br />
							{t('landing.cta.titleSecond')}
						</h2>
					</div>
					<div className='flex flex-col justify-end gap-4 border-t border-line-strong px-6 py-8 md:border-t-0 md:border-l md:p-12'>
						<p className='text-ink-soft'>{APP_URL ? t('landing.cta.description') : t('landing.waitlist.ctaDescription')}</p>
						<div className='flex flex-wrap gap-2'>
							<ButtonLink href={APP_URL ? '#pricing' : WAITLIST_PATH} track={APP_URL ? 'cta_plans' : 'cta_waitlist'}>
								{APP_URL ? t('landing.cta.cloud') : t('landing.waitlist.cta')} <span aria-hidden='true'>→</span>
							</ButtonLink>
							<ButtonLink href={docsUrl(locale, SELF_HOSTING_DOCS_PATH)} variant='ghost' track='cta_self_host'>
								{t('landing.cta.selfHost')}
							</ButtonLink>
						</div>
					</div>
				</div>
			</Container>
		</section>
	);
}
