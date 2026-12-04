'use client';

import { useTranslation } from '@templr/i18n/react';
import { GripVerticalIcon, ImageIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DemoFrame } from '../use-editor-demo';
import { MockupSlashMenu } from './mockup-slash-menu';

interface EmailBlockProps {
	readonly children: ReactNode;
	/** Whether the drag handle is next to this block. */
	readonly handle?: boolean;
}

/** A block of the email, with the drag handle of the editor on its left. */
function EmailBlock({ children, handle = false }: EmailBlockProps) {
	return (
		<div className='relative'>
			<span className={`absolute top-0.5 -left-7 flex size-6 items-center justify-center rounded-sm text-zinc-400 transition-opacity duration-300 ${handle ? 'opacity-100' : 'opacity-0'}`}>
				<GripVerticalIcon className='size-4' />
			</span>
			{children}
		</div>
	);
}

interface PlanCardProps {
	readonly name: string;
	readonly price: string;
}

/** A card of the "Two pricing plans" section preset. */
function PlanCard({ name, price }: PlanCardProps) {
	const { t } = useTranslation();
	const features = [t('landing.hero.mockup.feature'), t('landing.hero.mockup.featureTwo'), t('landing.hero.mockup.featureThree')];

	return (
		<div className='flex flex-col gap-1.5 rounded-lg border border-[#e5e7eb] p-5 text-center text-sm'>
			<h3 className='text-lg font-semibold'>{name}</h3>
			<p className='text-2xl'>
				<strong>{price}</strong> <span className='text-sm'>{t('landing.hero.mockup.planPeriod')}</span>
			</p>
			<p className='text-[#6b7280]'>{t('landing.hero.mockup.planDescription')}</p>
			{features.map(feature => (
				<p key={feature}>
					<strong>✓</strong> {feature}
				</p>
			))}
			<span className='mt-1 self-center rounded-md bg-black px-4 py-2 text-white'>{t('landing.hero.mockup.choosePlan')}</span>
		</div>
	);
}

/** The email in the editor's canvas. It is always white, like in the app. */
export function MockupEmail({ handle, pricing, typed }: DemoFrame) {
	const { t } = useTranslation();

	return (
		<div className='flex min-w-0 flex-1 flex-col overflow-hidden bg-[oklch(0.97_0_0)]/30 p-6'>
			<div className='mx-auto flex w-[680px] shrink-0 grow flex-col gap-4 overflow-hidden border bg-white px-10 py-8 text-black shadow-xs'>
				<p className='text-center text-2xl font-semibold tracking-tight'>{t('landing.hero.mockup.brand')}</p>
				{/* Placeholder until the campaign image is provided. */}
				<div aria-label={t('landing.hero.mockup.imageAlt')} className='flex h-[200px] shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-400' role='img'>
					<ImageIcon className='size-8' />
				</div>
				<EmailBlock handle={handle === 'heading'}>
					<h2 className='text-[26px] leading-tight font-semibold'>
						{t('landing.hero.mockup.heading')} <span className='rounded-[0.375em] border border-black/8 bg-black/5 box-decoration-clone px-[0.35em] py-[0.05em]'>{'{{ firstName }}'}</span>
					</h2>
				</EmailBlock>
				<p className='text-sm leading-relaxed'>{t('landing.hero.mockup.body')}</p>
				<span className='self-start rounded-md bg-black px-4 py-2 text-sm text-white'>{t('landing.hero.mockup.cta')}</span>
				<div className={`grid shrink-0 transition-[grid-template-rows,opacity] duration-700 ease-in-out ${pricing ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
					<div className='min-h-0 overflow-hidden'>
						<EmailBlock>
							<div className='grid grid-cols-2 gap-4'>
								<PlanCard name={t('landing.hero.mockup.plan')} price={t('landing.hero.mockup.planPrice')} />
								<PlanCard name={t('landing.hero.mockup.planTwo')} price={t('landing.hero.mockup.planTwoPrice')} />
							</div>
						</EmailBlock>
					</div>
				</div>
				<EmailBlock handle={handle !== 'heading'}>
					<p className='flex h-5 items-center text-sm'>
						{typed}
						<span className='h-4 w-px animate-caret-blink bg-black' />
						{typed === '' && <span className='ml-1 text-zinc-400'>Press '/' for commands</span>}
					</p>
					{typed !== '' && <MockupSlashMenu query={typed} />}
				</EmailBlock>
				<p className='flex justify-between border-t border-[#e5e7eb] pt-3 text-xs text-[#6b7280]'>
					<span>{t('landing.hero.mockup.footer')}</span>
					<span className='underline'>{t('landing.hero.mockup.unsubscribe')}</span>
				</p>
			</div>
		</div>
	);
}
