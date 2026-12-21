'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Input } from '@templr/ui/components/input';
import { ToggleGroup, ToggleGroupItem } from '@templr/ui/components/toggle-group';
import { DownloadIcon, MonitorIcon, SmartphoneIcon, TabletIcon } from 'lucide-react';
import { useState } from 'react';

const DEVICES = [
	{ icon: MonitorIcon, value: 'desktop' },
	{ icon: TabletIcon, value: 'tablet' },
	{ icon: SmartphoneIcon, value: 'mobile' },
] as const;

type Device = (typeof DEVICES)[number]['value'];

/** How wide the sample email is on each screen size. */
const WIDTHS: Readonly<Record<Device, string>> = { desktop: 'w-full', mobile: 'w-1/2', tablet: 'w-3/4' };

/** The preview of a template: a value for its variable, the screen sizes and the HTML download. */
export function ExportPreview() {
	const { t } = useTranslation();
	const [device, setDevice] = useState<Device>('desktop');
	const [name, setName] = useState('John Doe');

	return (
		<div className='flex h-full flex-col gap-3 p-3'>
			<Input aria-label='firstName' className='h-8 text-xs' onChange={event => setName(event.target.value)} value={name} />
			<div className='flex flex-wrap items-center justify-between gap-2'>
				<ToggleGroup
					aria-label={t('templates.preview.device')}
					onValueChange={value => setDevice(current => DEVICES.find(item => item.value === value[0])?.value ?? current)}
					size='sm'
					spacing={0}
					value={[device]}
					variant='outline'
				>
					{DEVICES.map(({ icon: Icon, value }) => (
						<ToggleGroupItem aria-label={t(`templates.preview.devices.${value}`)} key={value} value={value}>
							<Icon />
						</ToggleGroupItem>
					))}
				</ToggleGroup>
				{/* A picture of the button: there is nothing to download here. */}
				<div inert>
					<Button size='sm'>
						<DownloadIcon />
						{t('templates.preview.download')}
					</Button>
				</div>
			</div>
			<div className={`mx-auto flex flex-1 flex-col gap-2 rounded-md border bg-white p-3 text-neutral-900 transition-[width] duration-200 ${WIDTHS[device]}`}>
				<p className='truncate text-sm font-semibold'>
					{t('landing.product.variables.greeting')} {name || t('landing.product.variables.fallback')},
				</p>
				<p className='text-xs text-neutral-500'>{t('landing.hero.mockup.planDescription')}</p>
			</div>
		</div>
	);
}
