'use client';

import { useTranslation } from '@templr/i18n/react';
import { Tabs, TabsList, TabsTrigger } from '@templr/ui/components/tabs';
import { BlocksIcon, Columns2Icon, Heading1Icon, MousePointerIcon } from 'lucide-react';
import { BlockGroup } from '@/features/editor-mockup/components/mockup-panel';

const BLOCKS = [
	['title', Heading1Icon],
	['button', MousePointerIcon],
	['twoColumns', Columns2Icon],
	['component', BlocksIcon],
] as const;

/** A piece of the editor's side panel: its tabs and some of its blocks. */
export function DesignPreview() {
	const { t } = useTranslation();

	return (
		<>
			<Tabs className='gap-0' defaultValue='blocks'>
				<div className='border-b p-2'>
					<TabsList className='w-full'>
						<TabsTrigger value='blocks'>{t('templates.editor.sidebar.blocks')}</TabsTrigger>
						<TabsTrigger value='properties'>{t('templates.editor.sidebar.properties')}</TabsTrigger>
						<TabsTrigger value='variables'>{t('templates.editor.sidebar.variables')}</TabsTrigger>
					</TabsList>
				</div>
			</Tabs>
			<div className='p-3'>
				<BlockGroup blocks={BLOCKS} title={t('templates.editor.blockCategories.layout')} />
			</div>
		</>
	);
}
