import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@templr/ui/components/accordion';
import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { TextLink } from '@/components/text-link';
import { getLocale, getT } from '@/lib/i18n';
import { docsUrl } from '@/lib/site';
import { FAQ_ITEMS } from '../items';

/**
 * The FAQ section of the landing page: the heading and an accordion of
 * questions in a rounded container.
 */
export async function FaqSection() {
	const t = await getT();
	const locale = await getLocale();

	return (
		<section id='faq' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={t('landing.faq.title')}
					aside={
						<p className='max-w-[420px] text-[16.5px] text-ink-soft'>
							{t('landing.faq.descriptionStart')}{' '}
							<TextLink href={docsUrl(locale)} className='underline underline-offset-4'>
								{t('landing.faq.docs')}
							</TextLink>{' '}
							{t('landing.faq.descriptionEnd')}
						</p>
					}
				/>
				<div className='overflow-hidden rounded-[22px] border border-line-strong'>
					<Accordion>
						{FAQ_ITEMS.map(item => (
							<AccordionItem key={item} value={item} className='border-line-strong'>
								<AccordionTrigger className='items-center gap-6 rounded-none px-6 py-5 text-[17px] tracking-[-0.02em] hover:no-underline focus-visible:ring-ink/40 focus-visible:ring-inset md:px-10 md:py-6 md:text-[19px]'>
									{t(`landing.faq.items.${item}.question`)}
								</AccordionTrigger>
								<AccordionContent className='max-w-[68ch] px-6 pb-6 text-[15px] text-ink-soft md:px-10'>{t(`landing.faq.items.${item}.answer`)}</AccordionContent>
							</AccordionItem>
						))}
					</Accordion>
				</div>
			</Container>
		</section>
	);
}
