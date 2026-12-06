'use client';

import { useTranslation } from '@templr/i18n/react';
import { Field, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { NodeSelection, Selection } from '@tiptap/pm/state';
import { type Editor, useCurrentEditor, useEditorState } from '@tiptap/react';
import { useId } from 'react';

/** The thickness limits of a divider, in pixels. */
const MIN_THICKNESS = 1;
const MAX_THICKNESS = 20;

/** The color and thickness of a new divider, as the email theme sets them. */
const DEFAULT_COLOR = '#000000';
const DEFAULT_THICKNESS = 2;

const COLOR = 'border-top-color';
const THICKNESS = 'border-top-width';

/** The `[property, value]` pairs of an inline style. */
function declarations(style: string): [string, string][] {
	return style.split(';').flatMap(part => {
		const separator = part.indexOf(':');
		if (separator === -1) return [];
		const property = part.slice(0, separator).trim().toLowerCase();
		const value = part.slice(separator + 1).trim();
		return property === '' || value === '' ? [] : [[property, value]];
	});
}

function readDeclaration(style: string, property: string): string | undefined {
	return declarations(style).find(([name]) => name === property)?.[1];
}

function writeDeclaration(style: string, property: string, value: string): string {
	return [...declarations(style).filter(([name]) => name !== property), [property, value]].map(([name, text]) => `${name}:${text}`).join(';');
}

/** The inline style of the divider at a position, read from the document. */
function readDividerStyle(editor: Editor, position: number): string {
	const style = editor.state.doc.nodeAt(position)?.attrs.style;
	return typeof style === 'string' ? style : '';
}

/**
 * Stores the inline style of the divider at a position. `@react-email/editor`
 * rejects every change to the document while a divider is selected (so typing
 * does not replace it), attribute changes included: the selection moves to the
 * text before it for the change and comes back after.
 */
function writeDividerStyle(editor: Editor, position: number, style: string): void {
	const node = editor.state.doc.nodeAt(position);
	if (node?.type.name !== 'horizontalRule') return;
	editor.view.dispatch(editor.state.tr.setSelection(Selection.near(editor.state.doc.resolve(position), -1)));
	editor.view.dispatch(editor.state.tr.setNodeMarkup(position, null, { ...node.attrs, style }));
	editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, position)));
}

interface DividerPropertiesProps {
	/** The position of the selected divider in the document. */
	readonly position: number;
}

/**
 * The Properties tab of a selected divider: the color and thickness of its
 * line, which the email draws as the top border of the divider.
 */
export function DividerProperties({ position }: DividerPropertiesProps) {
	const { t } = useTranslation();
	const { editor } = useCurrentEditor();
	const style = useEditorState({ editor, selector: ({ editor: current }) => (current ? readDividerStyle(current, position) : '') }) ?? '';
	const onStyleChange = (next: string) => {
		if (editor) writeDividerStyle(editor, position, next);
	};
	const colorId = useId();
	const thicknessId = useId();
	const color = readDeclaration(style, COLOR);
	const thickness = Number.parseInt(readDeclaration(style, THICKNESS) ?? '', 10);
	const current = Number.isNaN(thickness) ? DEFAULT_THICKNESS : thickness;

	function commitThickness(input: HTMLInputElement) {
		const next = Number(input.value);
		if (Number.isInteger(next) && next >= MIN_THICKNESS && next <= MAX_THICKNESS) {
			if (next !== current) onStyleChange(writeDeclaration(style, THICKNESS, `${next}px`));
		} else input.value = String(current);
	}

	return (
		<section className='flex flex-col gap-2'>
			<Field orientation='horizontal'>
				<FieldLabel className='min-w-0 flex-1 text-xs font-normal text-muted-foreground' htmlFor={colorId}>
					{t('templates.editor.divider.color')}
				</FieldLabel>
				<Input
					className='h-6 w-12 cursor-pointer p-1 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-0'
					id={colorId}
					onChange={event => onStyleChange(writeDeclaration(style, COLOR, event.target.value))}
					type='color'
					value={color?.startsWith('#') && color.length === 7 ? color : DEFAULT_COLOR}
				/>
			</Field>
			<Field orientation='horizontal'>
				<FieldLabel className='min-w-0 flex-1 text-xs font-normal text-muted-foreground' htmlFor={thicknessId}>
					{t('templates.editor.divider.thickness')}
				</FieldLabel>
				<Input
					className='h-6 w-16 text-xs'
					defaultValue={current}
					id={thicknessId}
					inputMode='numeric'
					key={current}
					onBlur={event => commitThickness(event.currentTarget)}
					onKeyDown={event => {
						if (event.key === 'Enter') commitThickness(event.currentTarget);
						if (event.key === 'Escape') event.currentTarget.value = String(current);
					}}
				/>
			</Field>
		</section>
	);
}
