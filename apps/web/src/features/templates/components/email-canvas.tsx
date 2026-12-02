'use client';

import { BubbleMenu, SlashCommand, type SlashCommandItem } from '@react-email/editor/ui';
import type { Content, Editor, Extensions } from '@tiptap/core';
import { EditorContent, EditorContext, useEditor } from '@tiptap/react';
import { type ReactNode, useEffect, useMemo } from 'react';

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
 * side panel. The email is a white card as wide as the rendered email.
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
					<div className='mx-auto flex w-[calc(600px+5rem)] shrink-0 grow flex-col overflow-hidden rounded-xl border bg-white px-10 py-8 shadow-xs'>
						<EditorContent className='flex flex-1 flex-col [&>.ProseMirror]:flex-1' editor={editor} />
					</div>
				</div>
				{sidebar}
			</div>
			{editor && (
				<>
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
