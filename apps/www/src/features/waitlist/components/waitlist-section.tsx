import { Container } from '@/components/container';
import { getT } from '@/lib/i18n';
import { WaitlistForm } from './waitlist-form';

/** The `#waitlist` anchor: the sign-up for Templr Cloud, shown while there is no app to sign up to. */
export async function WaitlistSection() {
	const t = await getT();

	return (
		<section id='waitlist' className='scroll-mt-16 pt-32'>
			<Container>
				<div className='grid gap-8 rounded-[22px] bg-lilac p-8 md:grid-cols-2 md:p-12'>
					<div className='flex flex-col gap-4'>
						<span className='font-mono text-[11px] text-ink-soft uppercase'>{t('landing.waitlist.label')}</span>
						<h2 className='text-[clamp(34px,4.6vw,56px)] leading-[1.02] font-medium tracking-[-0.04em]'>{t('landing.waitlist.title')}</h2>
						<p className='max-w-[48ch] text-ink-soft'>{t('landing.waitlist.description')}</p>
					</div>
					<WaitlistForm />
				</div>
			</Container>
		</section>
	);
}
