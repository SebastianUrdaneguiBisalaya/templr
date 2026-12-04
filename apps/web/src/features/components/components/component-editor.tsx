'use client';

import { useTranslation } from '@templr/i18n/react';
import type { TemplateDocument } from '@templr/templates/schemas';
import { Badge } from '@templr/ui/components/badge';
import { useCallback } from 'react';
import { PageActions } from '@/features/dashboard/components/page-actions';
import { useCan } from '@/features/permissions/schema';
import { DocumentCanvas, SaveControls, useDocumentEditor } from '@/features/templates/components/document-editor';
import { updateComponentAction } from '@/lib/components/actions';

interface ComponentEditorProps {
	readonly componentId: string;
	/** The saved document. */
	readonly document: TemplateDocument;
	readonly name: string;
	readonly workspaceId: string;
}

/**
 * Edits a reusable component with the same editor as templates (blocks,
 * properties and variables). Changes are saved only with the Save button or
 * `⌘S` / `Ctrl+S`. Roles that cannot update templates see it read-only.
 */
export function ComponentEditor({ componentId, document, name, workspaceId }: ComponentEditorProps) {
	const { t } = useTranslation();
	// Components use the template roles.
	const canEdit = useCan('update', { id: componentId, type: 'template' });
	const saveDocument = useCallback((draft: TemplateDocument) => updateComponentAction(workspaceId, componentId, { document: draft }), [componentId, workspaceId]);
	const editor = useDocumentEditor({
		editable: canEdit,
		messages: { invalid: t('components.editor.invalid'), saveFailed: t('components.editor.saveFailed') },
		saveDocument,
	});

	return (
		// As tall as the screen below the breadcrumb row (`h-12`) and, from `md`, inside the inset panel's margins (`m-2`), so the canvas and the side panel scroll on their own.
		<div className='flex h-[calc(100svh-3rem)] md:h-[calc(100svh-4rem)] flex-col'>
			{/* The breadcrumbs show the name; the heading stays for screen readers. */}
			<h1 className='sr-only'>{name}</h1>
			<PageActions>
				<div className='flex items-center gap-3'>
					{canEdit ? <SaveControls onSave={() => void editor.save()} status={editor.status} /> : <Badge variant='outline'>{t('templates.editor.readOnly')}</Badge>}
				</div>
			</PageActions>
			<DocumentCanvas document={document} editable={canEdit} editor={editor} workspaceId={workspaceId} />
		</div>
	);
}
