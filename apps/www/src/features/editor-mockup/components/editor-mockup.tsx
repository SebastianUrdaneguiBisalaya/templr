'use client';

import { useTranslation } from '@templr/i18n/react';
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
	const { t } = useTranslation();
	const texts = { body: t('landing.hero.mockup.email.body'), brand: t('landing.hero.mockup.email.brand'), heading: t('landing.hero.mockup.email.heading') };
	const { frame, ref } = useEditorDemo({ body: texts.body.length, brand: texts.brand.length, heading: texts.heading.length });

	return (
		<SidebarProvider ref={ref} className='h-full min-h-0 bg-sidebar'>
			<MockupSidebar />
			{/* The classes of the `inset` variant, which needs the fixed sidebar to apply them itself. */}
			<SidebarInset className='mt-2 mr-2 min-w-0 overflow-hidden rounded-t-xl shadow-sm'>
				<MockupHeader unsaved={frame.written.brand > 0} />
				<div className='flex min-h-0 flex-1'>
					<MockupEmail {...frame} texts={texts} />
					<MockupPanel />
				</div>
			</SidebarInset>
		</SidebarProvider>
	);
}
