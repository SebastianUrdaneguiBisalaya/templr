import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { getT } from '@/lib/i18n';
import { Teams } from './teams';

/** The section about workspaces and roles. */
export async function TeamsSection() {
	const t = await getT();

	return (
		<section id='teams' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={
						<>
							{t('landing.teams.title')} <span className='text-muted'>{t('landing.teams.titleMuted')}</span>
						</>
					}
					aside={<p className='max-w-[420px] text-[16.5px] text-ink-soft'>{t('landing.teams.description')}</p>}
				/>
				<Teams />
			</Container>
		</section>
	);
}
