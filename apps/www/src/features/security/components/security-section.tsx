import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { getT } from '@/lib/i18n';
import { SECURITY_ITEMS } from '../items';

/**
 * The security section of the landing page: the heading and a grid of cards,
 * one per security default. Only the outer container is rounded; the
 * hairlines between the cards are the grid gap over the line color.
 */
export async function SecuritySection() {
	const t = await getT();

	return (
		<section id='security' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={
						<>
							{t('landing.security.title')} <span className='text-muted'>{t('landing.security.titleMuted')}</span>
						</>
					}
					aside={<p className='max-w-[420px] text-[16.5px] text-ink-soft'>{t('landing.security.description')}</p>}
				/>
				<ul className='grid gap-px overflow-hidden rounded-[22px] border border-line-strong bg-line-strong sm:grid-cols-2 lg:grid-cols-4'>
					{SECURITY_ITEMS.map((item, index) => (
						<li key={item} className='flex min-h-[180px] flex-col gap-2 bg-paper px-7 pt-7 pb-8'>
							<span className='font-mono text-[11px] text-muted'>
								{String(index + 1).padStart(2, '0')} / {t(`landing.security.items.${item}.label`)}
							</span>
							<h3 className='mt-auto text-[17px] font-medium tracking-[-0.02em]'>{t(`landing.security.items.${item}.title`)}</h3>
							<p className='text-[13.5px] text-ink-soft'>{t(`landing.security.items.${item}.text`)}</p>
						</li>
					))}
				</ul>
			</Container>
		</section>
	);
}
