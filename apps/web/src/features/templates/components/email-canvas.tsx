'use client';

import { EMAIL_FONTS } from '@templr/templates/schemas';
import './email-canvas.css';
import './variable-chip.css';
import { offset } from '@floating-ui/dom';
import { getEmailTheming } from '@react-email/editor/plugins';
import { BubbleMenu, SlashCommand, type SlashCommandItem } from '@react-email/editor/ui';
import { brandTokenProperties } from '@templr/render/brand';
import type { Content, Editor, Extensions } from '@tiptap/core';
import { DragHandle, type DragHandleProps } from '@tiptap/extension-drag-handle-react';
import { EditorContent, EditorContext, useEditor, useEditorState } from '@tiptap/react';
import { GripHorizontalIcon, GripVerticalIcon } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { readCanvasStyles } from '../canvas-styles';
import { useTemplateBrand } from './brand-context';
import { columnDragRules, type DragTargetKind, dragTargetKind, type Pointer } from './drag-targets';

/** Every web font of the editor. */
const CANVAS_FONTS_URL = `https://fonts.googleapis.com/css2?${EMAIL_FONTS.flatMap(font => (font.google === null ? [] : [`family=${font.google}`])).join('&')}&display=swap`;

interface EmailCanvasProps {
	readonly content: Content;
	readonly editable: boolean;
	readonly extensions: Extensions;
	/** Called when the editor is created, and with `null` when it is destroyed. */
	readonly onEditor: (editor: Editor | null) => void;
	/** Called after every change to the document. */
	readonly onUpdate: () => void;
	/** Shown at the right of the canvas, inside the editor context (e.g. the blocks and properties panel). */
	readonly sidebar?: ReactNode;
	/** The blocks of the `/` menu. */
	readonly slashCommands: SlashCommandItem[];
}

/**
 * The `@react-email/editor` editing surface, composed like its `EmailEditor`
 * (bubble menus and the `/` menu) but with our own `/` commands and room for a
 * side panel. The email is a white card as wide as the rendered email. While
 * editing, every block, also inside sections and columns, has a handle to drag
 * it to a new place, and sections and columns show subtle guides.
 */
export function EmailCanvas({ content, editable, extensions, onEditor, onUpdate, sidebar, slashCommands }: EmailCanvasProps) {
	// While the editor starts, `@react-email/editor` normalizes the document (e.g. wraps it in its
	// email container); those changes are not edits, so updates count only once it is created.
	const created = useRef(false);
	const editor = useEditor(
		{
			content,
			editable,
			extensions,
			immediatelyRender: false,
			onCreate: ({ editor: ready }) => {
				created.current = true;
				onEditor(ready);
			},
			onDestroy: () => {
				created.current = false;
				onEditor(null);
			},
			onUpdate: () => {
				if (created.current) onUpdate();
			},
		},
		[extensions]
	);
	const context = useMemo(() => ({ editor }), [editor]);
	const { brand } = useTemplateBrand();
	// The brand tokens as CSS custom properties, so the styles that reference them show their values.
	const brandProperties = useMemo(() => brandTokenProperties(brand.tokens), [brand.tokens]);
	const canvas = useEditorState({ editor, selector: ({ editor: current }) => readCanvasStyles(current ? getEmailTheming(current).styles : []) }) ?? readCanvasStyles([]);
	const pointer = useRef<Pointer | null>(null);
	// Read by the handle's position while it moves; the state only switches its icon.
	const targetKind = useRef<DragTargetKind>('block');
	const [handleKind, setHandleKind] = useState<DragTargetKind>('block');
	const nested = useMemo<NonNullable<DragHandleProps['nested']>>(() => ({ edgeDetection: 'none', rules: columnDragRules(() => pointer.current) }), []);
	// Blocks in a column keep their handle inside their left edge, and a column at the middle of its
	// top edge: outside, the handle would sit over the previous column, and reaching it would target
	// that column instead. Other blocks have it at their left.
	const handlePosition = useMemo<NonNullable<DragHandleProps['computePositionConfig']>>(
		() => ({
			middleware: [
				offset(({ rects }) => {
					if (targetKind.current === 'column') return { crossAxis: 2, mainAxis: -(rects.reference.width + rects.floating.width) / 2 };
					return targetKind.current === 'inColumn' ? -rects.floating.width : 4;
				}),
			],
			placement: 'left-start',
			strategy: 'absolute',
		}),
		[]
	);

	useEffect(() => {
		editor?.setEditable(editable);
	}, [editable, editor]);

	// The drag rules for columns need the pointer; the handle finds its target on the next frame.
	useEffect(() => {
		if (!editor) return;
		const dom = editor.view.dom;
		const track = (event: MouseEvent) => {
			pointer.current = { x: event.clientX, y: event.clientY };
		};
		dom.addEventListener('mousemove', track);
		return () => dom.removeEventListener('mousemove', track);
	}, [editor]);

	return (
		<EditorContext value={context}>
			{/* The web fonts the blocks can use, so the canvas shows them. */}
			<link href={CANVAS_FONTS_URL} precedence='default' rel='stylesheet' />
			<div className='flex min-h-0 flex-1'>
				<div className='flex min-w-0 flex-1 flex-col overflow-auto bg-muted/30 p-6'>
					{/*
					 * The email card, drawn like the sent email: the body background fills it and the
					 * content is centered at the email's content width (600px unless set), so lines break
					 * like in the inbox; narrower screens scroll sideways. White in light and dark mode,
					 * like most inboxes show it. The editor theme styles `.ProseMirror` as the email body
					 * (and resets its padding), so the card's padding lives on this wrapper, where the
					 * drag handle sits. It defines the brand tokens for the styles inside.
					 */}
					<div
						className='email-canvas relative mx-auto flex shrink-0 grow flex-col overflow-hidden border bg-white px-10 py-8 shadow-xs'
						style={{ ...brandProperties, backgroundColor: canvas.background, width: `calc(${canvas.contentWidth} + 5rem + 2px)` }}
					>
						<EditorContent className='flex flex-1 flex-col [&>.ProseMirror]:flex-1' editor={editor} />
					</div>
				</div>
				{sidebar}
			</div>
			{editor && (
				<>
					{editable && (
						<DragHandle
							computePositionConfig={handlePosition}
							editor={editor}
							nested={nested}
							onNodeChange={({ editor: current, node, pos }) => {
								const kind = node === null ? 'block' : dragTargetKind(current, node.type.name, pos);
								targetKind.current = kind;
								setHandleKind(kind);
							}}
						>
							<div className='flex size-6 cursor-grab items-center justify-center rounded-sm bg-white/90 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 active:cursor-grabbing'>
								{handleKind === 'column' ? <GripHorizontalIcon className='size-4' /> : <GripVerticalIcon className='size-4' />}
							</div>
						</DragHandle>
					)}
					<BubbleMenu hideWhenActiveMarks={['link']} hideWhenActiveNodes={['button', 'horizontalRule', 'image']} />
					<BubbleMenu.LinkDefault />
					<BubbleMenu.ButtonDefault />
					<BubbleMenu.ImageDefault />
					<SlashCommand items={slashCommands} />
				</>
			)}
		</EditorContext>
	);
}
