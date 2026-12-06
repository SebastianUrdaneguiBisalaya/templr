'use client';

import { useTranslation } from '@templr/i18n/react';
import {
	DARK_COLOR_NAMES,
	DARK_COLORS_KEY,
	type DarkColorName,
	type DarkColors,
	DEFAULT_DARK_COLORS,
	darkColorSchema,
	GLOBAL_CONTENT_NODE_TYPE,
	globalContentDataSchema,
} from '@templr/templates/schemas';
import { Button } from '@templr/ui/components/button';
import { Field, FieldDescription, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { type Editor, useCurrentEditor, useEditorState } from '@tiptap/react';
import { PlusIcon, XIcon } from 'lucide-react';
import { useId } from 'react';

/** The dark colors of the editor's document, `{}` when it has none or they are not valid. */
function readDarkColors(editor: Editor): DarkColors {
	const global = editor.state.doc.content.content.find(node => node.type.name === GLOBAL_CONTENT_NODE_TYPE);
	const data = globalContentDataSchema.safeParse(global?.attrs.data ?? {});
	return data.success ? data.data[DARK_COLORS_KEY] : {};
}

/**
 * Stores the dark colors in the document's global content node, creating it
 * at the start of the document when there is none, as `@react-email/editor`
 * does for the email styles.
 */
function writeDarkColors(editor: Editor, colors: DarkColors): void {
	const type = editor.schema.nodes[GLOBAL_CONTENT_NODE_TYPE];
	if (!type) return;
	editor
		.chain()
		.command(({ tr }) => {
			let position: number | null = null;
			tr.doc.forEach((node, offset) => {
				if (position === null && node.type === type) position = offset;
			});
			if (position === null) {
				tr.insert(0, type.create({ data: { [DARK_COLORS_KEY]: colors } }));
				return true;
			}
			const data = tr.doc.nodeAt(position)?.attrs.data;
			tr.setNodeAttribute(position, 'data', { ...(typeof data === 'object' && data !== null ? data : {}), [DARK_COLORS_KEY]: colors });
			return true;
		})
		.run();
}

interface ColorRowProps {
	readonly name: DarkColorName;
	readonly onChange: (value: string | undefined) => void;
	readonly value: string | undefined;
}

/** One dark color: a color input with a button to clear it, or a button to set it while it is unset. */
function ColorRow({ name, onChange, value }: ColorRowProps) {
	const { t } = useTranslation();
	const id = useId();
	const label = t(`templates.editor.darkColors.colors.${name}`);

	return (
		<Field orientation='horizontal'>
			<FieldLabel className='min-w-0 flex-1 text-xs font-normal text-muted-foreground' htmlFor={id}>
				{label}
			</FieldLabel>
			{value === undefined ? (
				<Button id={id} onClick={() => onChange(DEFAULT_DARK_COLORS[name])} size='xs' variant='outline'>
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
							if (parsed.success) onChange(parsed.data);
						}}
						type='color'
						value={value}
					/>
					<Button aria-label={t('templates.editor.darkColors.clear', { name: label })} onClick={() => onChange(undefined)} size='icon-xs' variant='ghost'>
						<XIcon />
					</Button>
				</>
			)}
		</Field>
	);
}

/**
 * The dark mode section of the email's Properties: optional background, text,
 * link and button colors for clients in dark mode. Each one can be set and
 * cleared; a template without any renders as before.
 */
export function DarkColorsProperties() {
	const { t } = useTranslation();
	const { editor } = useCurrentEditor();
	const colors = useEditorState({ editor, selector: ({ editor: current }) => (current ? readDarkColors(current) : {}) }) ?? {};
	const anySet = DARK_COLOR_NAMES.some(name => colors[name] !== undefined);

	function change(name: DarkColorName, value: string | undefined) {
		if (!editor) return;
		const next: DarkColors = { ...colors };
		if (value === undefined) delete next[name];
		else next[name] = value;
		writeDarkColors(editor, next);
	}

	return (
		<section className='flex flex-col gap-2 border-t pt-4'>
			<div className='flex h-6 items-center justify-between gap-2'>
				<h3 className='text-xs font-medium text-muted-foreground'>{t('templates.editor.darkColors.title')}</h3>
				{anySet && editor && (
					<Button onClick={() => writeDarkColors(editor, {})} size='xs' variant='ghost'>
						{t('templates.editor.darkColors.clearAll')}
					</Button>
				)}
			</div>
			<FieldDescription className='text-xs'>{t('templates.editor.darkColors.description')}</FieldDescription>
			{DARK_COLOR_NAMES.map(name => (
				<ColorRow key={name} name={name} onChange={value => change(name, value)} value={colors[name]} />
			))}
		</section>
	);
}
