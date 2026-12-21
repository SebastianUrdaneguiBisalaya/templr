'use client';

import { useTranslation } from '@templr/i18n/react';
import { BarChart3Icon, LayoutGridIcon, MegaphoneIcon, MessageSquareQuoteIcon, PanelBottomIcon, PanelTopIcon, ShoppingCartIcon, TagIcon } from 'lucide-react';

/** Some of the ready-made sections of the editor, with the icons of their categories. */
const SECTIONS = [
	['headerLogoNavigation', PanelTopIcon],
	['marketingHero', MegaphoneIcon],
	['pricingTwo', TagIcon],
	['testimonialCentered', MessageSquareQuoteIcon],
	['statsThree', BarChart3Icon],
	['productTwo', ShoppingCartIcon],
	['galleryGrid', LayoutGridIcon],
	['footerSocial', PanelBottomIcon],
] as const;

/** The sections of the editor's Blocks tab. */
export function SectionsPreview() {
	const { t } = useTranslation();

	return (
		<div className='flex h-full flex-col gap-2 p-3' inert>
			<h4 className='text-xs font-medium text-muted-foreground'>{t('templates.editor.blockCategories.sections')}</h4>
			<div className='grid flex-1 auto-rows-fr grid-cols-2 gap-2 sm:grid-cols-4'>
				{SECTIONS.map(([id, Icon]) => (
					<div className='flex flex-col items-center justify-center gap-1.5 rounded-md border bg-background px-2 py-3 text-center text-xs' key={id}>
						<Icon className='size-5 text-muted-foreground' />
						<span className='line-clamp-2'>{t(`templates.editor.sections.presets.${id}.title`)}</span>
					</div>
				))}
			</div>
		</div>
	);
}
