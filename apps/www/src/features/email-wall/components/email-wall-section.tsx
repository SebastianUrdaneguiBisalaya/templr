import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { getT } from '@/lib/i18n';
import { listEmails } from '../emails';
import { EmailWall } from './email-wall';

/** The emails made with Templr, on a wall as wide as the screen. */
export async function EmailWallSection() {
	const t = await getT();

	return (
		<section id='emails' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={
						<>
							{t('landing.emailWall.title')} <span className='text-muted'>{t('landing.emailWall.titleMuted')}</span>
						</>
					}
					aside={<p className='max-w-[420px] text-[16.5px] text-ink-soft'>{t('landing.emailWall.description')}</p>}
				/>
			</Container>
			<EmailWall emails={listEmails()} />
		</section>
	);
}
