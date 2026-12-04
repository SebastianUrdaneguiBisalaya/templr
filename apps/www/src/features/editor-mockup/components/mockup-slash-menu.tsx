'use client';

import { useTranslation } from '@templr/i18n/react';
import { Heading1Icon, Heading2Icon, Heading3Icon, ListIcon, TagIcon, TextIcon } from 'lucide-react';

const TEXT_ITEMS = [
	['text', TextIcon],
	['title', Heading1Icon],
	['subtitle', Heading2Icon],
	['heading', Heading3Icon],
	['bulletList', ListIcon],
] as const;

const PRICING_ITEMS = ['pricingTwo', 'pricingSingle'] as const;

/** An item of the menu, with the look of the `@react-email/editor` default theme. */
const ITEM = 'flex items-center gap-2 rounded-[10px] px-2 py-1.5 text-sm leading-5 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground';
const CATEGORY = 'px-2 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase';

interface MockupSlashMenuProps {
	/** What is typed after the empty line; past the `/`, the menu shows the matching sections. */
	readonly query: string;
}

/** The `/` menu of the editor. */
export function MockupSlashMenu({ query }: MockupSlashMenuProps) {
	const { t } = useTranslation();

	return (
		<div className='absolute top-full left-0 z-10 mt-1 w-64 rounded-xl border bg-white p-1 text-left shadow-lg'>
			{query === '/' ? (
				<>
					<div className={CATEGORY}>{t('templates.editor.blockCategories.text')}</div>
					{TEXT_ITEMS.map(([key, Icon], index) => (
						<div className={`${ITEM} ${index === 0 ? 'bg-black/4' : ''}`} key={key}>
							<Icon />
							{t(`templates.editor.blocks.${key}.title`)}
						</div>
					))}
				</>
			) : (
				<>
					<div className={CATEGORY}>{t('templates.editor.blockCategories.sections')}</div>
					{PRICING_ITEMS.map((key, index) => (
						<div className={`${ITEM} ${index === 0 ? 'bg-black/4' : ''}`} key={key}>
							<TagIcon />
							{t(`templates.editor.sections.presets.${key}.title`)}
						</div>
					))}
				</>
			)}
		</div>
	);
}
