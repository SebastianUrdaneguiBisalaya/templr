'use client';

import { BubbleMenu, SlashCommand, type SlashCommandItem } from '@react-email/editor/ui';
import type { Content, Editor, Extensions } from '@tiptap/core';
import { EditorProvider } from '@tiptap/react';
import type { ReactNode } from 'react';

interface EmailCanvasProps {
	readonly children?: ReactNode;
	readonly className?: string;
	readonly content: Content;
	readonly editable: boolean;
	readonly extensions: Extensions;
	/** Called when the editor is created, and with `null` when it is destroyed. */
	readonly onEditor: (editor: Editor | null) => void;
	/** Called after every change to the document. */
	readonly onUpdate: () => void;
	/** The blocks of the `/` menu. */
	readonly slashCommands: SlashCommandItem[];
}

/**
 * The `@react-email/editor` editing surface, composed like its `EmailEditor`
 * (bubble menus and the `/` menu) but with our own `/` commands, such as
 * uploading an image or picking one from the workspace images.
 */
export function EmailCanvas({ children, className, content, editable, extensions, onEditor, onUpdate, slashCommands }: EmailCanvasProps) {
	return (
		<EditorProvider
			content={content}
			editable={editable}
			editorContainerProps={{ className }}
			extensions={extensions}
			immediatelyRender={false}
			onCreate={({ editor }) => onEditor(editor)}
			onDestroy={() => onEditor(null)}
			onUpdate={onUpdate}
		>
			<BubbleMenu hideWhenActiveMarks={['link']} hideWhenActiveNodes={['button', 'horizontalRule']} />
			<BubbleMenu.LinkDefault />
			<BubbleMenu.ButtonDefault />
			<BubbleMenu.ImageDefault />
			<SlashCommand items={slashCommands} />
			{children}
		</EditorProvider>
	);
}
