'use client';

import './component-block.css';
import { useTranslation } from '@templr/i18n/react';
import { ComponentNode } from '@templr/templates/extensions';
import { Spinner } from '@templr/ui/components/spinner';
import { type NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { BlocksIcon, CircleAlertIcon } from 'lucide-react';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { previewComponentAction } from '@/lib/components/actions';

/** The workspace whose components the editor shows; set by the canvas. */
export const ComponentWorkspaceContext = createContext<string | null>(null);

type PreviewState = { readonly status: 'error' } | { readonly status: 'loading' } | { readonly status: 'missing' } | { readonly html: string; readonly name: string; readonly status: 'ready' };

/** The rendered component in a frame as tall as its content; it cannot be edited or run scripts. */
function ComponentFrame({ html, name }: { readonly html: string; readonly name: string }) {
	const frame = useRef<HTMLIFrameElement>(null);
	const [height, setHeight] = useState(0);

	function measure() {
		const body = frame.current?.contentDocument?.body;
		if (body) setHeight(body.scrollHeight);
	}

	return (
		<iframe
			className='pointer-events-none block w-full border-0 bg-transparent'
			onLoad={measure}
			ref={frame}
			// Same origin only to measure its height; scripts stay blocked.
			sandbox='allow-same-origin'
			srcDoc={html}
			style={{ height }}
			tabIndex={-1}
			title={name}
		/>
	);
}

/** A component inside a template: its current content, read-only, or a notice when it was deleted. */
function ComponentBlockView({ node }: NodeViewProps) {
	const { t } = useTranslation();
	const workspaceId = useContext(ComponentWorkspaceContext);
	// Attributes are loosely typed by TipTap; anything but an id is a missing component.
	const componentId = typeof node.attrs.componentId === 'string' ? node.attrs.componentId : '';
	const [state, setState] = useState<PreviewState>({ status: 'loading' });

	useEffect(() => {
		if (workspaceId === null || componentId === '') {
			setState({ status: 'missing' });
			return;
		}
		let active = true;
		setState({ status: 'loading' });
		void previewComponentAction(workspaceId, componentId).then(preview => {
			if (!active) return;
			if (preview.ok) setState({ html: preview.data.html, name: preview.data.name, status: 'ready' });
			else setState({ status: preview.error.code === 'not_found' ? 'missing' : 'error' });
		});
		return () => {
			active = false;
		};
	}, [componentId, workspaceId]);

	return (
		<NodeViewWrapper className='component-block' contentEditable={false}>
			<span className='component-block-label'>
				<BlocksIcon aria-hidden size={12} />
				{state.status === 'ready' ? state.name : t('templates.editor.component.label')}
			</span>
			{state.status === 'ready' ? (
				<ComponentFrame html={state.html} name={state.name} />
			) : state.status === 'loading' ? (
				<div className='flex h-16 items-center justify-center'>
					<Spinner />
				</div>
			) : (
				<div className='flex items-center gap-2 p-4 text-sm text-muted-foreground' role='status'>
					<CircleAlertIcon aria-hidden size={16} />
					{state.status === 'missing' ? t('templates.editor.component.missing') : t('templates.editor.component.failed')}
				</div>
			)}
		</NodeViewWrapper>
	);
}

/**
 * The component block of the editor: the shared {@link ComponentNode} (same
 * name, attributes and output as the server), shown with its current content.
 * Its content is edited from the Components page, never from the template.
 */
export const ComponentBlock = ComponentNode.extend({
	// Read back from the HTML the node renders, so a copied component pastes as the same component.
	addAttributes() {
		return {
			componentId: { default: null, parseHTML: element => element.getAttribute('data-component') },
		};
	},
	addNodeView() {
		return ReactNodeViewRenderer(ComponentBlockView);
	},
});
