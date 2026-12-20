'use client';

import { useTranslation } from '@templr/i18n/react';
import { BLOCK_DARK_PROPERTIES, CONTAINER_BLOCK_NODE_TYPE, DEFAULT_DARK_COLORS, darkColorSchema, EMAIL_FONTS } from '@templr/templates/schemas';
import { Button } from '@templr/ui/components/button';
import { Field, FieldDescription, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { ImageIcon, PlusIcon, XIcon } from 'lucide-react';
import { useContext, useId, useState } from 'react';
import { readStyleValue, writeStyleValues } from '../style-values';
import { AssetPickerDialog } from './asset-picker-dialog';
import { ComponentWorkspaceContext } from './component-block';

/** The blocks that can show an image behind their content. */
const BACKGROUND_IMAGE_BLOCKS: ReadonlySet<string> = new Set(['section', CONTAINER_BLOCK_NODE_TYPE]);

/** The value of the font select that leaves the block with the email's font. */
const DEFAULT_FONT = 'default';

/** The dark colors a block can set, with the color each one starts at. */
const DARK_ROWS = [
	{ key: 'background', start: DEFAULT_DARK_COLORS.background },
	{ key: 'text', start: DEFAULT_DARK_COLORS.text },
	{ key: 'border', start: '#3f3f46' },
] as const;

interface BlockStylePropertiesProps {
	/** The node type of the selected block. */
	readonly nodeType: string;
	/** Stores the new inline style of the block. */
	readonly onStyleChange: (style: string) => void;
	/** The inline style of the selected block. */
	readonly style: string;
}

/**
 * The styles of the selected block the inspector does not offer: its font, the
 * image behind a section or container, and its colors in dark mode.
 */
export function BlockStyleProperties({ nodeType, onStyleChange, style }: BlockStylePropertiesProps) {
	const { t } = useTranslation();
	const workspaceId = useContext(ComponentWorkspaceContext);
	const [picking, setPicking] = useState(false);
	const baseId = useId();
	const family = readStyleValue(style, 'font-family');
	const font = EMAIL_FONTS.find(option => option.stack === family);
	const image = readStyleValue(style, 'background-image');

	const set = (values: Readonly<Record<string, string | undefined>>) => onStyleChange(writeStyleValues(style, values));

	return (
		<section className='flex flex-col gap-2 border-t pt-4'>
			<Field orientation='horizontal'>
				<FieldLabel className='min-w-0 flex-1 text-xs font-normal text-muted-foreground'>{t('templates.editor.blockStyle.font')}</FieldLabel>
				<Select onValueChange={name => set({ 'font-family': EMAIL_FONTS.find(option => option.name === name)?.stack })} value={font?.name ?? DEFAULT_FONT}>
					<SelectTrigger aria-label={t('templates.editor.blockStyle.font')} className='w-44' size='sm'>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={DEFAULT_FONT}>{t('templates.editor.blockStyle.defaultFont')}</SelectItem>
						{EMAIL_FONTS.map(option => (
							<SelectItem key={option.name} value={option.name}>
								{option.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</Field>

			{BACKGROUND_IMAGE_BLOCKS.has(nodeType) && workspaceId && (
				<>
					<Field orientation='horizontal'>
						<FieldLabel className='min-w-0 flex-1 text-xs font-normal text-muted-foreground'>{t('templates.editor.blockStyle.backgroundImage')}</FieldLabel>
						<Button onClick={() => setPicking(true)} size='xs' variant='outline'>
							<ImageIcon />
							{t('templates.editor.blockStyle.choose')}
						</Button>
						{image && (
							<Button
								aria-label={t('templates.editor.blockStyle.removeImage')}
								onClick={() => set({ 'background-image': undefined, 'background-position': undefined, 'background-size': undefined })}
								size='icon-xs'
								variant='ghost'
							>
								<XIcon />
							</Button>
						)}
					</Field>
					{image &&
						(['background-position', 'background-size'] as const).map(property => (
							<Field key={property} orientation='horizontal'>
								<FieldLabel className='min-w-0 flex-1 text-xs font-normal text-muted-foreground' htmlFor={`${baseId}-${property}`}>
									{t(property === 'background-size' ? 'templates.editor.blockStyle.imageSize' : 'templates.editor.blockStyle.imagePosition')}
								</FieldLabel>
								<Input
									className='h-7 w-44 text-xs'
									id={`${baseId}-${property}`}
									onChange={event => set({ [property]: event.target.value })}
									value={readStyleValue(style, property) ?? ''}
								/>
							</Field>
						))}
					<AssetPickerDialog
						onOpenChange={setPicking}
						onPick={url => set({ 'background-image': `url('${url}')`, 'background-position': 'center', 'background-repeat': 'no-repeat', 'background-size': 'cover' })}
						open={picking}
						workspaceId={workspaceId}
					/>
				</>
			)}

			<h3 className='pt-2 text-xs font-medium text-muted-foreground'>{t('templates.editor.blockStyle.darkTitle')}</h3>
			<FieldDescription className='text-xs'>{t('templates.editor.blockStyle.darkDescription')}</FieldDescription>
			{DARK_ROWS.map(({ key, start }) => {
				const property = BLOCK_DARK_PROPERTIES[key];
				const value = readStyleValue(style, property);
				const label = t(`templates.editor.blockStyle.dark.${key}`);
				const id = `${baseId}-${key}`;
				return (
					<Field key={key} orientation='horizontal'>
						<FieldLabel className='min-w-0 flex-1 text-xs font-normal text-muted-foreground' htmlFor={id}>
							{label}
						</FieldLabel>
						{value === undefined ? (
							<Button id={id} onClick={() => set({ [property]: start })} size='xs' variant='outline'>
								<PlusIcon />
								{t('templates.editor.darkColors.set')}
							</Button>
						) : (
							<>
								<Input
									className='h-6 w-12 cursor-pointer p-1 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-0'
									id={id}
									onChange={event => {
										const parsed = darkColorSchema.safeParse(event.target.value);
										if (parsed.success) set({ [property]: parsed.data });
									}}
									type='color'
									value={value}
								/>
								<Button aria-label={t('templates.editor.darkColors.clear', { name: label })} onClick={() => set({ [property]: undefined })} size='icon-xs' variant='ghost'>
									<XIcon />
								</Button>
							</>
						)}
					</Field>
				);
			})}
		</section>
	);
}
