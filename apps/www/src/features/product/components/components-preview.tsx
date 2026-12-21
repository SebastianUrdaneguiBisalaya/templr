'use client';

import { useTranslation } from '@templr/i18n/react';
import { Card } from '@templr/ui/components/card';
import { BlocksIcon } from 'lucide-react';

/** Templates that use the header component. */
const TEMPLATES = ['welcome', 'invoice', 'reset'] as const;

/** The header of the component: its color changes everywhere at once. */
function Header() {
	return (
		<span className='flex h-4 items-center gap-1 rounded-sm px-1.5 motion-safe:animate-component-sync bg-neutral-900'>
			<span className='h-1 w-4 rounded-full bg-white/85' />
			<span className='ml-auto h-1 w-2 rounded-full bg-white/50' />
		</span>
	);
}

/** A header component and the cards of the drafts that follow it. */
export function ComponentsPreview() {
	const { t } = useTranslation();

	return (
		<div className='flex h-full flex-col gap-3 p-3'>
			<div className='rounded-md border border-dashed p-2'>
				<span className='mb-1.5 flex items-center gap-1 text-xs text-muted-foreground'>
					<BlocksIcon aria-hidden className='size-3' />
					{t('landing.product.components.header')}
				</span>
				<Header />
			</div>
			<div className='grid flex-1 grid-cols-3 gap-3'>
				{TEMPLATES.map(template => (
					<Card className='gap-0 py-0' key={template}>
						<div className='flex flex-1 flex-col gap-1.5 border-b bg-muted p-2'>
							<Header />
							<span className='h-1 rounded-full bg-neutral-300' />
							<span className='h-1 w-2/3 rounded-full bg-neutral-300' />
						</div>
						<p className='truncate p-2 text-xs font-medium'>{t(`landing.product.components.templates.${template}`)}</p>
					</Card>
				))}
			</div>
		</div>
	);
}
