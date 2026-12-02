'use client';

import './component-block.css';
import { useTranslation } from '@templr/i18n/react';
import { HtmlNode } from '@templr/templates/extensions';
import { Button } from '@templr/ui/components/button';
import { type NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { CodeIcon } from 'lucide-react';
import { useState } from 'react';
import { HtmlEditorDialog } from './html-editor-dialog';
import { HtmlFrame } from './html-frame';

/** An HTML block in the canvas: its HTML previewed in a sandboxed frame, edited as code in a dialog. */
function HtmlBlockView({ editor, node, updateAttributes }: NodeViewProps) {
	const { t } = useTranslation();
	const [editing, setEditing] = useState(false);
	// Attributes are loosely typed by TipTap; anything but a string is an empty block.
	const html = typeof node.attrs.html === 'string' ? node.attrs.html : '';
	const editable = editor.isEditable;

	return (
		<NodeViewWrapper className='component-block' contentEditable={false} onDoubleClick={() => editable && setEditing(true)}>
			<span className='component-block-label'>
				<CodeIcon aria-hidden size={12} />
				{t('templates.editor.html.label')}
			</span>
			{editable && (
				<Button className='absolute top-1 right-1 z-1' onClick={() => setEditing(true)} size='xs' variant='outline'>
					{t('templates.editor.html.edit')}
				</Button>
			)}
			{html.trim() === '' ? <p className='p-4 text-sm text-muted-foreground'>{t('templates.editor.html.empty')}</p> : <HtmlFrame html={html} title={t('templates.editor.html.label')} />}
			<HtmlEditorDialog html={html} onOpenChange={setEditing} onSave={value => updateAttributes({ html: value })} open={editing} />
		</NodeViewWrapper>
	);
}

/**
 * The HTML block of the editor: the shared {@link HtmlNode} (same name,
 * attributes and output as the server), previewed in the canvas.
 */
export const HtmlBlock = HtmlNode.extend({
	// Read back from the HTML the node renders, so a copied block pastes with its HTML.
	addAttributes() {
		return {
			html: { default: '', parseHTML: element => element.getAttribute('data-html') ?? '' },
		};
	},
	addNodeView() {
		return ReactNodeViewRenderer(HtmlBlockView);
	},
});
