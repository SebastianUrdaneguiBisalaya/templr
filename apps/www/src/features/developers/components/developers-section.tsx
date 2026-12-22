import { ButtonLink } from '@/components/button-link';
import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { apiVersionLinks } from '@/lib/docs/source';
import { getLocale, getT } from '@/lib/i18n';
import { APP_URL, docsUrl } from '@/lib/site';
import { ApiKeysPreview } from './api-keys-preview';
import { ApiPreview } from './api-preview';

/** The developers section, the `#developers` anchor of the navbar: the render call, the API keys and the reference. */
export async function DevelopersSection() {
	const t = await getT();
	const locale = await getLocale();
	const reference = apiVersionLinks(['typescript', 'api-reference', 'v1'], locale)[0]?.url ?? docsUrl(locale);

	return (
		<section id='developers' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={
						<>
							{t('landing.developers.title')} <span className='text-muted'>{t('landing.developers.titleMuted')}</span>
						</>
					}
					aside={<p className='max-w-[420px] text-[16.5px] text-ink-soft'>{t('landing.developers.description')}</p>}
				/>
				<div className='rounded-[22px] bg-sky px-4 py-8 sm:p-11'>
					<div className='mx-auto flex max-w-[720px] flex-col gap-3.5 lg:max-w-none'>
						<div className='flex flex-col gap-3.5 lg:grid lg:grid-cols-2'>
							<div className='app-ui min-w-0 overflow-hidden rounded-2xl border border-ink bg-background text-sm'>
								<ApiPreview />
							</div>
							<div className='app-ui min-w-0 overflow-hidden rounded-2xl border border-ink bg-background px-2 py-1 text-sm'>
								<ApiKeysPreview />
							</div>
						</div>
						<div className='flex flex-wrap gap-2 pt-2'>
							<ButtonLink href={reference} size='sm' track='developers_reference'>
								{t('landing.developers.reference')}
							</ButtonLink>
							{APP_URL && (
								<ButtonLink href={`${APP_URL}/api/v1/openapi.json`} size='sm' variant='outline' track='developers_openapi'>
									openapi.json
								</ButtonLink>
							)}
						</div>
					</div>
				</div>
			</Container>
		</section>
	);
}
