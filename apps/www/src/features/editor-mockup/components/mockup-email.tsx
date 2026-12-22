'use client';

import { useTranslation } from '@templr/i18n/react';
import { GripVerticalIcon } from 'lucide-react';
import { Archivo } from 'next/font/google';
import Image from 'next/image';
import type { ReactNode } from 'react';
import type { DemoFrame, DemoTextKey } from '../use-editor-demo';
import { MockupSlashMenu } from './mockup-slash-menu';

/** The font of the email. It is not preloaded: only the mockup uses it. */
const archivo = Archivo({ preload: false, style: ['normal', 'italic'], subsets: ['latin'] });

/** The photo of the email, the same file as `public/emails/VeloxRun-light.html`. */
const PHOTO_URL = 'https://templr-405714066745-us-east-1-an.s3.us-east-1.amazonaws.com/d7427c9a-9daf-420b-9d45-0cbf698e0857/e67de84f-ac17-4c29-878e-899177f71580.png';

/** The figures of the "Three stats" section preset. */
const STATS = [
	['distance', '8.4'],
	['pace', '5:40'],
	['runners', '312'],
] as const;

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
			{written > 0 && written < text.length && <span className='-mr-px inline-block h-[1em] w-px animate-caret-blink bg-current align-middle' />}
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

interface MockupEmailProps extends DemoFrame {
	readonly texts: Readonly<Record<DemoTextKey, string>>;
}

/** The email in the editor's canvas. It is always white, like in the app. */
export function MockupEmail({ handle, slash, texts, variable, written }: MockupEmailProps) {
	const { t } = useTranslation();

	return (
		<div data-demo='canvas' className='flex min-w-0 flex-1 flex-col overflow-hidden bg-[oklch(0.97_0_0)]/30 p-6'>
			<div data-demo='email' className={`relative mx-auto flex w-[680px] shrink-0 grow flex-col border bg-white text-black shadow-xs ${archivo.className}`}>
				<div className='relative flex h-[540px] shrink-0 flex-col overflow-hidden px-11 pt-7 pb-8 text-white'>
					<div data-demo='image' className='absolute inset-0'>
						<Image src={PHOTO_URL} alt={t('landing.hero.mockup.email.imageAlt')} fill sizes='680px' priority className='object-cover object-[50%_45%]' />
						<div className='absolute inset-0 bg-[linear-gradient(rgb(0_0_0/0.25),transparent_35%,rgb(0_0_0/0.94))]' />
					</div>
					<div className='relative flex items-start justify-between'>
						<p className='text-2xl font-black italic'>
							<TypedText text={texts.brand} written={written.brand} />
						</p>
						<p className={`pt-1.5 text-[11px] font-semibold tracking-[0.16em] uppercase ${written.brand === texts.brand.length ? '' : 'invisible'}`}>
							{t('landing.hero.mockup.email.eyebrow')}
						</p>
					</div>
					<div className='relative mt-auto flex flex-col gap-4'>
						<EmailBlock handle={handle === 'heading'}>
							<h2 className='text-[54px] leading-[1.1] font-black tracking-[-0.02em] whitespace-pre-line italic'>
								<TypedText text={texts.heading} written={written.heading} />
							</h2>
						</EmailBlock>
						<p className='text-sm leading-relaxed text-[#d4d4d8]'>
							<TypedText text={texts.body} written={written.body} />{' '}
							<span className={`rounded-[0.375em] border border-white/20 bg-white/15 px-[0.35em] py-[0.05em] whitespace-nowrap text-white ${variable ? '' : 'invisible'}`}>
								{'{{ firstName }}'}
							</span>
						</p>
						<span data-demo='button' className='self-start bg-[#d9ff3d] px-8 py-4 text-[13px] leading-none font-black tracking-[0.12em] text-[#0b0b0c] uppercase'>
							{t('landing.hero.mockup.email.cta')}
						</span>
					</div>
				</div>
				<div data-demo='stats' className='shrink-0 overflow-hidden px-11'>
					<div className='-ml-7 pt-6 pl-7'>
						<EmailBlock handle={handle === 'stats'}>
							<div className='grid grid-cols-3 text-center'>
								{STATS.map(([key, value]) => (
									<div data-demo='stat' key={key}>
										<p className='text-[40px] leading-[1.1] font-black italic'>{value}</p>
										<p className='pt-2 text-[11px] font-semibold tracking-[0.14em] text-[#55565c] uppercase'>{t(`landing.hero.mockup.email.${key}`)}</p>
									</div>
								))}
							</div>
						</EmailBlock>
					</div>
				</div>
				<div data-demo='slot' className='relative z-10 px-11 py-6'>
					<EmailBlock handle={handle === 'slot'}>
						<p className='flex h-5 items-center text-sm'>
							{slash}
							<span className={`h-4 w-px animate-caret-blink bg-black ${handle === 'slot' || handle === 'stats' ? '' : 'invisible'}`} />
							{slash === '' && <span className='ml-1 text-zinc-400'>Press '/' for commands</span>}
						</p>
						{slash !== '' && <MockupSlashMenu query={slash} />}
					</EmailBlock>
				</div>
				<p data-demo='footer' className='mx-11 flex justify-between border-t border-[#e4e4e7] pt-3 pb-6 text-xs text-[#6b7280]'>
					<span>{t('landing.hero.mockup.email.footer')}</span>
					<span className='underline'>{t('landing.hero.mockup.unsubscribe')}</span>
				</p>
			</div>
		</div>
	);
}
