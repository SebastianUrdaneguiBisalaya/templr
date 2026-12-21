import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { getT } from '@/lib/i18n';
import { ColorModePreview } from './color-mode-preview';
import { ComponentsPreview } from './components-preview';
import { ExportPreview } from './export-preview';
import { FeatureTile } from './feature-tile';
import { ImportPreview } from './import-preview';
import { SectionsPreview } from './sections-preview';
import { VariablesPreview } from './variables-preview';

/** The smaller features, listed under the tiles. */
const MORE = ['bucket', 'audit', 'passwords', 'languages'] as const;

/** The product section, the `#product` anchor of the navbar: the main features, each with a mockup of the app. */
export async function ProductSection() {
	const t = await getT();

	return (
		<section id='product' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={
						<>
							{t('landing.product.title')} <span className='text-muted'>{t('landing.product.titleMuted')}</span>
						</>
					}
					aside={<p className='max-w-[420px] text-[16.5px] text-ink-soft'>{t('landing.product.description')}</p>}
				/>
				<div className='grid gap-3.5 lg:grid-cols-6'>
					<FeatureTile className='bg-mint lg:col-span-4' number='01' text={t('landing.product.components.text')} title={t('landing.product.components.title')}>
						<ComponentsPreview />
					</FeatureTile>
					<FeatureTile className='bg-butter lg:col-span-2' number='02' text={t('landing.product.variables.text')} title={t('landing.product.variables.title')}>
						<VariablesPreview />
					</FeatureTile>
					<FeatureTile className='bg-lilac lg:col-span-2' fill number='03' text={t('landing.product.colorModes.text')} title={t('landing.product.colorModes.title')}>
						<ColorModePreview />
					</FeatureTile>
					<FeatureTile className='bg-sky lg:col-span-4' number='04' text={t('landing.product.htmlImport.text')} title={t('landing.product.htmlImport.title')}>
						<ImportPreview />
					</FeatureTile>
					<FeatureTile className='bg-peach lg:col-span-3' number='05' text={t('landing.product.sections.text')} title={t('landing.product.sections.title')}>
						<SectionsPreview />
					</FeatureTile>
					<FeatureTile className='bg-pink lg:col-span-3' number='06' text={t('landing.product.export.text')} title={t('landing.product.export.title')}>
						<ExportPreview />
					</FeatureTile>
				</div>
				<ul className='mt-3.5 grid gap-px overflow-hidden rounded-[22px] border border-line-strong bg-line-strong sm:grid-cols-2 lg:grid-cols-4'>
					{MORE.map(item => (
						<li className='flex flex-col gap-1 bg-paper px-6 py-5' key={item}>
							<b className='text-[15px] font-medium'>{t(`landing.product.more.${item}.title`)}</b>
							<span className='text-[13.5px] text-ink-soft'>{t(`landing.product.more.${item}.text`)}</span>
						</li>
					))}
				</ul>
			</Container>
		</section>
	);
}
