'use client';

import { useTranslation } from '@templr/i18n/react';
import { ToggleGroup, ToggleGroupItem } from '@templr/ui/components/toggle-group';
import { CheckIcon, ContrastIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useState } from 'react';

const MODES = [
	{ icon: SunIcon, value: 'light' },
	{ icon: MoonIcon, value: 'dark' },
	{ icon: ContrastIcon, value: 'inverted' },
] as const;

/** The features listed in the sample email, translated under `landing.hero.mockup`. */
const FEATURES = ['feature', 'featureTwo', 'featureThree'] as const;

type Mode = (typeof MODES)[number]['value'];

/** The look of the sample email in each mode. */
const EMAIL_CLASSES: Readonly<Record<Mode, string>> = {
	dark: 'bg-neutral-900 text-neutral-100',
	inverted: 'bg-white text-neutral-900 invert hue-rotate-180',
	light: 'bg-white text-neutral-900',
};

/** The color mode switch of the template preview, over a sample email. */
export function ColorModePreview() {
	const { t } = useTranslation();
	const [mode, setMode] = useState<Mode>('light');

	return (
		<div className='flex h-full flex-col gap-3 p-3'>
			<ToggleGroup
				aria-label={t('templates.preview.colorMode')}
				onValueChange={value => setMode(current => MODES.find(item => item.value === value[0])?.value ?? current)}
				size='sm'
				spacing={0}
				value={[mode]}
				variant='outline'
			>
				{MODES.map(({ icon: Icon, value }) => (
					<ToggleGroupItem aria-label={t(`templates.preview.colorModes.${value}`)} key={value} value={value}>
						<Icon />
						{t(`templates.preview.colorModes.${value}`)}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
			<div className={`flex flex-1 flex-col gap-3 rounded-md border p-4 transition-colors ${EMAIL_CLASSES[mode]}`}>
				<p className='text-sm font-semibold'>{t('landing.hero.mockup.brand')}</p>
				<p className='text-base font-semibold'>{t('landing.hero.mockup.heading')}</p>
				<p className='text-xs opacity-70'>{t('landing.hero.mockup.body')}</p>
				<ul className='flex flex-col gap-1.5 text-xs'>
					{FEATURES.map(feature => (
						<li className='flex items-center gap-2' key={feature}>
							<CheckIcon aria-hidden className='size-3.5 shrink-0 opacity-70' />
							{t(`landing.hero.mockup.${feature}`)}
						</li>
					))}
				</ul>
				<span className='self-start rounded-md bg-violet-600 px-3 py-1.5 text-xs text-white'>{t('landing.hero.mockup.cta')}</span>
				<p className='mt-auto border-t border-current/15 pt-3 text-[11px] opacity-60'>
					{t('landing.hero.mockup.footer')} · {t('landing.hero.mockup.unsubscribe')}
				</p>
			</div>
		</div>
	);
}
