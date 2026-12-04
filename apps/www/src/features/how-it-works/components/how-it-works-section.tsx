import type { ReactNode } from 'react';
import { Container } from '@/components/container';
import { SectionHeading } from '@/components/section-heading';
import { getT } from '@/lib/i18n';
import { DesignPreview } from './design-preview';
import { PublishPreview } from './publish-preview';
import { RenderPreview } from './render-preview';
import { StepRail } from './step-rail';

interface StepProps {
	/** The background of the preview. */
	readonly color: string;
	readonly number: string;
	/** A piece of the app's UI. */
	readonly preview: ReactNode;
	readonly text: string;
	readonly title: string;
}

function Step({ color, number, preview, text, title }: StepProps) {
	return (
		<li className='flex min-w-0 flex-col gap-4 bg-paper px-7 pt-10 pb-11'>
			<span className='relative z-10 grid size-12 place-items-center rounded-full border border-ink bg-paper font-mono text-[13px]'>{number}</span>
			<h3 className='mt-3.5 text-[22px] font-medium tracking-[-0.03em]'>{title}</h3>
			<p className='max-w-[34ch] text-[14.5px] text-ink-soft'>{text}</p>
			<div className={`mt-auto rounded-2xl p-4 ${color}`}>
				{/* `inert`: a picture of the app, not something to use. */}
				<div className='app-ui h-60 overflow-hidden rounded-[11px] border border-ink bg-background select-none' inert>
					{preview}
				</div>
			</div>
		</li>
	);
}

/** The three steps from design to render, each one drawn with the UI of the app. */
export async function HowItWorksSection() {
	const t = await getT();

	return (
		<section id='how-it-works' className='scroll-mt-16 pt-32'>
			<Container>
				<SectionHeading
					title={
						<>
							{t('landing.howItWorks.title')} <span className='text-muted'>{t('landing.howItWorks.titleMuted')}</span>
						</>
					}
					aside={<p className='max-w-[420px] text-[16.5px] text-ink-soft'>{t('landing.howItWorks.description')}</p>}
				/>
				<div className='relative overflow-hidden rounded-[22px] border border-line-strong'>
					<ol className='grid gap-px bg-line-strong md:grid-cols-3'>
						<Step color='bg-lilac' number='01' preview={<DesignPreview />} text={t('landing.howItWorks.design.text')} title={t('landing.howItWorks.design.title')} />
						<Step color='bg-peach' number='02' preview={<PublishPreview />} text={t('landing.howItWorks.publish.text')} title={t('landing.howItWorks.publish.title')} />
						<Step color='bg-mint' number='03' preview={<RenderPreview />} text={t('landing.howItWorks.render.text')} title={t('landing.howItWorks.render.title')} />
					</ol>
					<StepRail />
				</div>
			</Container>
		</section>
	);
}
