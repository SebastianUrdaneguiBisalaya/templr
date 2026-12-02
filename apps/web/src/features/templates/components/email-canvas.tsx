'use client';

import './email-canvas.css';
import { offset } from '@floating-ui/dom';
import { BubbleMenu, SlashCommand, type SlashCommandItem } from '@react-email/editor/ui';
import type { Content, Editor, Extensions } from '@tiptap/core';
import { DragHandle, type DragHandleProps } from '@tiptap/extension-drag-handle-react';
import { EditorContent, EditorContext, useEditor } from '@tiptap/react';
import { GripVerticalIcon } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef } from 'react';

/** The side of the drag handle, in pixels (`size-6`). */
const HANDLE_SIZE_PX = 24;

/** Whether the block at `pos` is a column or inside one. */
function isInColumn(editor: Editor, pos: number): boolean {
	if (pos < 0 || pos > editor.state.doc.content.size) return false;
	const resolved = editor.state.doc.resolve(pos);
	if (resolved.nodeAfter?.type.name === 'columnsColumn') return true;
	for (let depth = resolved.depth; depth > 0; depth--) {
		if (resolved.node(depth).type.name === 'columnsColumn') return true;
	}
	return false;
}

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
	const editor = useEditor(
		{
			content,
			editable,
			extensions,
			immediatelyRender: false,
			onCreate: ({ editor: created }) => onEditor(created),
			onDestroy: () => onEditor(null),
			onUpdate,
		},
		[extensions]
	);
	const context = useMemo(() => ({ editor }), [editor]);
	// A block in a column gets its handle inside its left edge: outside, it would sit over the
	// previous column, and reaching it would hover that column instead.
	const inColumn = useRef(false);
	const handlePosition = useMemo<NonNullable<DragHandleProps['computePositionConfig']>>(
		() => ({ middleware: [offset(() => (inColumn.current ? -HANDLE_SIZE_PX : 4))], placement: 'left-start', strategy: 'absolute' }),
		[]
	);

	useEffect(() => {
		editor?.setEditable(editable);
	}, [editable, editor]);

	return (
		<EditorContext value={context}>
			<div className='flex min-h-0 flex-1'>
				<div className='flex min-w-0 flex-1 flex-col overflow-auto bg-muted/30 p-6'>
					{/*
					 * The email card: white in light and dark mode, like most inboxes show it. The editor
					 * theme styles `.ProseMirror` as the email body (and resets its padding), so the card's
					 * padding and corners live on this wrapper; the body only grows to fill it. Its content is
					 * as wide as the rendered email (600px, the React Email container), so lines break like in
					 * the inbox; narrower screens scroll sideways.
					 */}
					<div className='email-canvas relative mx-auto flex w-[calc(600px+5rem)] shrink-0 grow flex-col overflow-hidden rounded-xl border bg-white px-10 py-8 shadow-xs'>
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
							nested
							onNodeChange={({ editor: current, node, pos }) => {
								inColumn.current = node !== null && isInColumn(current, pos);
							}}
						>
							<div className='flex size-6 cursor-grab items-center justify-center rounded-sm bg-white/90 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-600 active:cursor-grabbing'>
								<GripVerticalIcon className='size-4' />
							</div>
						</DragHandle>
					)}
					<BubbleMenu hideWhenActiveMarks={['link']} hideWhenActiveNodes={['button', 'horizontalRule']} />
					<BubbleMenu.LinkDefault />
					<BubbleMenu.ButtonDefault />
					<BubbleMenu.ImageDefault />
					<SlashCommand items={slashCommands} />
				</>
			)}
		</EditorContext>
	);
}
