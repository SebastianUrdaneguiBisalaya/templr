import { ButtonLink } from '@/components/button-link';
import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { getLocale, getT } from '@/lib/i18n';
import { docsUrl, SELF_HOSTING_DOCS_PATH } from '@/lib/site';
import { InstallTerminal } from './install-terminal';

/** The settings a self-hosted instance is configured with. */
const VARIABLES = [
	{ key: 'database', name: 'DATABASE_URL' },
	{ key: 'mailing', name: 'MAILING_PROVIDER' },
	{ key: 'storage', name: 'S3_*' },
] as const;

/** What Templr Cloud gives. */
const CLOUD = ['commercial', 'storage', 'limits', 'signIn', 'billing'] as const;

/** The `#self-hosted` anchor of the navbar: running Templr on your server or on Templr Cloud. */
export async function SelfHostingSection() {
	const t = await getT();
	const locale = await getLocale();

	return (
		<section id='self-hosted' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={
						<>
							{t('landing.selfHosting.title')} <span className='text-muted'>{t('landing.selfHosting.titleMuted')}</span>
						</>
					}
					aside={<p className='max-w-[420px] text-[16.5px] text-ink-soft'>{t('landing.selfHosting.description')}</p>}
				/>
				<div className='grid gap-3.5 lg:grid-cols-2'>
					<article className='flex min-w-0 flex-col gap-4 rounded-[22px] bg-butter p-8'>
						<span className='font-mono text-[11px] text-ink-soft uppercase'>{t('landing.selfHosting.server.label')}</span>
						<h3 className='text-[26px] font-medium tracking-[-0.025em]'>{t('landing.selfHosting.server.title')}</h3>
						<p className='max-w-[48ch] text-[14.5px] text-ink-soft'>{t('landing.selfHosting.server.text')}</p>
						<div className='app-ui overflow-hidden rounded-xl bg-background text-sm'>
							<InstallTerminal editComment={t('landing.selfHosting.server.editComment')} />
						</div>
						<dl className='mt-auto flex flex-col'>
							{VARIABLES.map(variable => (
								<div className='flex flex-wrap justify-between gap-x-4 border-t border-ink/15 py-2.5 text-[13px]' key={variable.key}>
									<dt className='font-mono'>{variable.name}</dt>
									<dd className='text-ink-soft'>{t(`landing.selfHosting.server.variables.${variable.key}`)}</dd>
								</div>
							))}
						</dl>
					</article>
					<article className='flex min-w-0 flex-col gap-4 rounded-[22px] border border-line-strong p-8'>
						<span className='font-mono text-[11px] text-muted uppercase'>{t('landing.selfHosting.cloud.label')}</span>
						<h3 className='text-[26px] font-medium tracking-[-0.025em]'>{t('landing.selfHosting.cloud.title')}</h3>
						<p className='max-w-[48ch] text-[14.5px] text-ink-soft'>{t('landing.selfHosting.cloud.text')}</p>
						<ul className='flex flex-col'>
							{CLOUD.map(item => (
								<li className='border-t border-line py-3 text-[14.5px]' key={item}>
									{t(`landing.selfHosting.cloud.items.${item}`)}
								</li>
							))}
						</ul>
						<div className='mt-auto flex flex-wrap gap-2'>
							<ButtonLink href='#pricing' track='self_hosting_plans'>
								{t('landing.selfHosting.cloud.plans')}
							</ButtonLink>
							<ButtonLink href={docsUrl(locale, SELF_HOSTING_DOCS_PATH)} variant='ghost' track='self_hosting_docs'>
								{t('landing.pricing.plans.selfHosted.cta')}
							</ButtonLink>
						</div>
					</article>
				</div>
			</Container>
		</section>
	);
}
