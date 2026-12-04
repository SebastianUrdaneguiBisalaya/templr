'use client';

import { useTranslation } from '@templr/i18n/react';
import { GripVerticalIcon } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import type { DemoFrame, DemoTextKey } from '../use-editor-demo';
import { MockupSlashMenu } from './mockup-slash-menu';

interface EmailBlockProps {
	readonly children: ReactNode;
	/** Whether the drag handle is next to this block. */
	readonly handle?: boolean;
}

interface TypedTextProps {
	readonly text: string;
	/** How many characters are written. */
	readonly written: number;
}

/** A text being written. The rest of it stays invisible, so the lines do not move. */
function TypedText({ text, written }: TypedTextProps) {
	return (
		<>
			{text.slice(0, written)}
			{written > 0 && written < text.length && <span className='-mr-px inline-block h-[1em] w-px animate-caret-blink bg-black align-middle' />}
			<span className='invisible'>{text.slice(written)}</span>
		</>
	);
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
		<div data-demo='plan' className='flex flex-col gap-1.5 rounded-lg border border-[#e5e7eb] p-5 text-center text-sm'>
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

interface MockupEmailProps extends DemoFrame {
	readonly texts: Readonly<Record<DemoTextKey, string>>;
}

/** The email in the editor's canvas. It is always white, like in the app. */
export function MockupEmail({ handle, slash, texts, variable, written }: MockupEmailProps) {
	const { t } = useTranslation();

	return (
		<div data-demo='canvas' className='flex min-w-0 flex-1 flex-col overflow-hidden bg-[oklch(0.97_0_0)]/30 p-6'>
			<div data-demo='email' className='relative mx-auto flex w-[680px] shrink-0 grow flex-col gap-4 border bg-white px-10 py-8 text-black shadow-xs'>
				<p className='text-center text-2xl font-semibold tracking-tight'>
					<TypedText text={texts.brand} written={written.brand} />
				</p>
				<div data-demo='image' className='shrink-0'>
					<Image src='/email.png' alt={t('landing.hero.mockup.imageAlt')} width={1536} height={512} sizes='600px' priority className='h-[200px] w-full rounded-lg object-cover' />
				</div>
				<EmailBlock handle={handle === 'heading'}>
					<h2 className='text-[26px] leading-tight font-semibold'>
						<TypedText text={texts.heading} written={written.heading} />{' '}
						<span className={`rounded-[0.375em] border border-black/8 bg-black/5 box-decoration-clone px-[0.35em] py-[0.05em] ${variable ? '' : 'invisible'}`}>{'{{ firstName }}'}</span>
					</h2>
				</EmailBlock>
				<p className='text-sm leading-relaxed'>
					<TypedText text={texts.body} written={written.body} />
				</p>
				<span data-demo='button' className='self-start rounded-md bg-black px-4 py-2 text-sm text-white'>
					{t('landing.hero.mockup.cta')}
				</span>
				{/* No gap above while it is empty: the negative margin takes back the one of the column. */}
				<div data-demo='pricing' className='-mb-4 shrink-0 overflow-hidden'>
					<div className='pb-4 pl-7 -ml-7'>
						<EmailBlock handle={handle === 'pricing'}>
							<div className='grid grid-cols-2 gap-4'>
								<PlanCard name={t('landing.hero.mockup.plan')} price={t('landing.hero.mockup.planPrice')} />
								<PlanCard name={t('landing.hero.mockup.planTwo')} price={t('landing.hero.mockup.planTwoPrice')} />
							</div>
						</EmailBlock>
					</div>
				</div>
				<div data-demo='slot' className='relative z-10'>
					<EmailBlock handle={handle === 'slot'}>
						<p className='flex h-5 items-center text-sm'>
							{slash}
							<span className={`h-4 w-px animate-caret-blink bg-black ${handle === 'slot' || handle === 'pricing' ? '' : 'invisible'}`} />
							{slash === '' && <span className='ml-1 text-zinc-400'>Press '/' for commands</span>}
						</p>
						{slash !== '' && <MockupSlashMenu query={slash} />}
					</EmailBlock>
				</div>
				<p data-demo='footer' className='flex justify-between border-t border-[#e5e7eb] pt-3 text-xs text-[#6b7280]'>
					<span>{t('landing.hero.mockup.footer')}</span>
					<span className='underline'>{t('landing.hero.mockup.unsubscribe')}</span>
				</p>
			</div>
		</div>
	);
}
