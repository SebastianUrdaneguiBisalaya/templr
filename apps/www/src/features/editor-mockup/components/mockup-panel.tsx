'use client';

import { useTranslation } from '@templr/i18n/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@templr/ui/components/tabs';
import {
	BlocksIcon,
	CodeIcon,
	Columns2Icon,
	Columns3Icon,
	Columns4Icon,
	Heading1Icon,
	Heading2Icon,
	Heading3Icon,
	ImageIcon,
	ImagesIcon,
	ListIcon,
	ListOrderedIcon,
	type LucideIcon,
	MousePointerIcon,
	MoveVerticalIcon,
	Rows2Icon,
	Share2Icon,
	SplitSquareVerticalIcon,
	SquareCodeIcon,
	TextIcon,
	TextQuoteIcon,
} from 'lucide-react';

/** The blocks of the editor's side panel, with the icons the editor shows. */
const TEXT_BLOCKS = [
	['text', TextIcon],
	['title', Heading1Icon],
	['subtitle', Heading2Icon],
	['heading', Heading3Icon],
	['bulletList', ListIcon],
	['numberedList', ListOrderedIcon],
	['quote', TextQuoteIcon],
	['code', SquareCodeIcon],
] as const;

const LAYOUT_BLOCKS = [
	['button', MousePointerIcon],
	['divider', SplitSquareVerticalIcon],
	['section', Rows2Icon],
	['twoColumns', Columns2Icon],
	['threeColumns', Columns3Icon],
	['fourColumns', Columns4Icon],
	['upload', ImageIcon],
	['spacer', MoveVerticalIcon],
	['social', Share2Icon],
	['component', BlocksIcon],
	['html', CodeIcon],
	['gallery', ImagesIcon],
] as const;

export type BlockKey = (typeof TEXT_BLOCKS)[number][0] | (typeof LAYOUT_BLOCKS)[number][0];

interface BlockGroupProps {
	readonly blocks: readonly (readonly [BlockKey, LucideIcon])[];
	readonly title: string;
}

/** A category of the Blocks tab: its title and a tile per block. */
export function BlockGroup({ blocks, title }: BlockGroupProps) {
	const { t } = useTranslation();

	return (
		<section className='flex flex-col gap-2'>
			<h2 className='text-xs font-medium text-muted-foreground'>{title}</h2>
			<div className='grid grid-cols-2 gap-2'>
				{blocks.map(([key, Icon]) => (
					<div className='flex flex-col items-center gap-1.5 rounded-md border bg-background px-2 py-3 text-center text-xs' key={key}>
						<Icon className='size-5 text-muted-foreground' />
						<span className='line-clamp-2'>{t(`templates.editor.blocks.${key}.title`)}</span>
					</div>
				))}
			</div>
		</section>
	);
}

/** The right panel of the editor, on its Blocks tab. */
export function MockupPanel() {
	const { t } = useTranslation();

	return (
		<aside className='flex w-80 shrink-0 flex-col border-l bg-background'>
			<Tabs className='flex min-h-0 flex-1 flex-col gap-0' defaultValue='blocks'>
				<div className='border-b p-2'>
					<TabsList className='w-full'>
						<TabsTrigger value='blocks'>{t('templates.editor.sidebar.blocks')}</TabsTrigger>
						<TabsTrigger value='properties'>{t('templates.editor.sidebar.properties')}</TabsTrigger>
						<TabsTrigger value='variables'>{t('templates.editor.sidebar.variables')}</TabsTrigger>
					</TabsList>
				</div>
				<TabsContent className='min-h-0 flex-1 overflow-hidden p-3' value='blocks'>
					<div className='flex flex-col gap-4'>
						<BlockGroup blocks={TEXT_BLOCKS} title={t('templates.editor.blockCategories.text')} />
						<BlockGroup blocks={LAYOUT_BLOCKS} title={t('templates.editor.blockCategories.layout')} />
					</div>
				</TabsContent>
			</Tabs>
		</aside>
	);
}
