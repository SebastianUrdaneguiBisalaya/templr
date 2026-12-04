'use client';

import { SidebarInset, SidebarProvider } from '@templr/ui/components/sidebar';
import { useEditorDemo } from '../use-editor-demo';
import { MockupEmail } from './mockup-email';
import { MockupHeader } from './mockup-header';
import { MockupPanel } from './mockup-panel';
import { MockupSidebar } from './mockup-sidebar';

/**
 * The template editor of the app, with fake data, drawn at a desktop size of
 * 1320×780 with the components of `packages/ui`. {@link MockupStage} scales it.
 */
export function EditorMockup() {
	const frame = useEditorDemo();

	return (
		<SidebarProvider className='h-full min-h-0 bg-sidebar'>
			<MockupSidebar />
			{/* The classes of the `inset` variant, which needs the fixed sidebar to apply them itself. */}
			<SidebarInset className='mt-2 mr-2 min-w-0 overflow-hidden rounded-t-xl shadow-sm'>
				<MockupHeader unsaved={frame.pricing} />
				<div className='flex min-h-0 flex-1'>
					<MockupEmail {...frame} />
					<MockupPanel />
				</div>
			</SidebarInset>
		</SidebarProvider>
	);
}
