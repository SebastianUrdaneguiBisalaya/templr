import { ButtonLink } from '@/components/button-link';
import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { ApiPreview } from '@/features/product/components/api-preview';
import { apiVersionLinks } from '@/lib/docs/source';
import { getLocale, getT } from '@/lib/i18n';
import { APP_URL, docsUrl } from '@/lib/site';
import { ApiKeysPreview } from './api-keys-preview';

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
				<div className='app-ui overflow-hidden rounded-[22px] border border-line-strong bg-background text-sm'>
					<ApiPreview />
					<div className='border-t px-2 py-1'>
						<ApiKeysPreview />
					</div>
				</div>
				<div className='mt-6 flex flex-wrap gap-2'>
					<ButtonLink href={reference} size='sm'>
						{t('landing.developers.reference')}
					</ButtonLink>
					<ButtonLink href={`${APP_URL}/api/v1/openapi.json`} size='sm' variant='ghost'>
						openapi.json
					</ButtonLink>
				</div>
			</Container>
		</section>
	);
}
