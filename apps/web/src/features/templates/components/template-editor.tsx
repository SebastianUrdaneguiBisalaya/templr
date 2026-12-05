'use client';

import type { PreviewValues } from '@templr/api';
import { useTranslation } from '@templr/i18n/react';
import type { TemplateBrand } from '@templr/render/brand';
import type { TemplateDocument, TemplateVariable } from '@templr/templates/schemas';
import { Badge } from '@templr/ui/components/badge';
import { toast } from '@templr/ui/components/toast';
import { useCallback, useMemo, useState } from 'react';
import { BreadcrumbLabels } from '@/features/dashboard/components/breadcrumb-labels';
import { PageActions } from '@/features/dashboard/components/page-actions';
import { useCan } from '@/features/permissions/schema';
import { listTemplateVariablesAction, previewTemplateAction, updateTemplateAction } from '@/lib/templates/actions';
import { type BrandKitOption, TemplateBrandContext, type TemplateBrandState } from './brand-context';
import { DocumentCanvas, SaveControls, useDocumentEditor } from './document-editor';
import { PublishButton } from './publish-button';
import { TemplateName } from './template-name';
import { TemplatePreview } from './template-preview';
import { VersionHistory, type VersionItem } from './version-history';

interface TemplateEditorProps {
	/** The brand kit linked to the template; `null` for the workspace default. */
	readonly brandKitId: string | null;
	/** Every brand kit of the workspace, the default first. */
	readonly brandKits: readonly BrandKitOption[];
	/** The brand of a workspace without brand kits. */
	readonly defaultBrand: TemplateBrand;
	/** The saved draft. */
	readonly document: TemplateDocument;
	readonly name: string;
	readonly templateId: string;
	/** Every published version, across all pages. */
	readonly totalVersions: number;
	/** The latest published versions, newest first. */
	readonly versions: readonly VersionItem[];
	readonly workspaceId: string;
}

/**
 * Edits a template's draft visually ({@link DocumentCanvas}). Changes are
 * saved only with the Save button or `⌘S` / `Ctrl+S` ({@link useDocumentEditor}).
 * Roles that cannot update templates see it read-only. The canvas shows the
 * tokens of the template's brand kit, which is changed (and saved right away)
 * in the Properties tab. Its actions (preview,
 * versions, save and publish) sit on the breadcrumb row and the email canvas
 * fills the rest of the page.
 */
export function TemplateEditor({ brandKitId: savedBrandKitId, brandKits, defaultBrand, document, name, templateId, totalVersions, versions, workspaceId }: TemplateEditorProps) {
	const { t } = useTranslation();
	const canEdit = useCan('update', { id: templateId, type: 'template' });
	const [brandKitId, setBrandKitId] = useState(savedBrandKitId);

	const changeBrandKit = useCallback(
		async (next: string | null) => {
			const previous = brandKitId;
			setBrandKitId(next);
			const updated = await updateTemplateAction(workspaceId, templateId, { brandKitId: next });
			if (updated.ok) return;
			setBrandKitId(previous);
			toast.add({ title: t('templates.editor.brand.changeFailed'), type: 'error' });
		},
		[brandKitId, t, templateId, workspaceId]
	);

	const brand = useMemo<TemplateBrandState>(() => {
		const kit = brandKits.find(option => option.id === brandKitId) ?? brandKits.find(option => option.isDefault);
		return { brand: kit?.brand ?? defaultBrand, brandKitId, brandKits, ...(canEdit ? { onBrandKitChange: (next: string | null) => void changeBrandKit(next) } : {}) };
	}, [brandKitId, brandKits, canEdit, changeBrandKit, defaultBrand]);
	const saveDocument = useCallback((draft: TemplateDocument) => updateTemplateAction(workspaceId, templateId, { document: draft }), [templateId, workspaceId]);
	const editor = useDocumentEditor({
		editable: canEdit,
		messages: { invalid: t('templates.editor.invalid'), saveFailed: t('templates.editor.saveFailed') },
		saveDocument,
	});
	const { save, status } = editor;

	/** Saves pending changes before publishing; nothing to do when the draft is already saved. */
	const saveBeforePublish = useCallback(() => (status === 'saved' ? Promise.resolve(true) : save()), [save, status]);

	/** Saves pending changes, then lists the variables of the saved draft, those inside its components included; the preview renders the saved draft. */
	const loadPreviewVariables = useCallback(async (): Promise<readonly TemplateVariable[] | null> => {
		if (canEdit && status !== 'saved' && !(await save())) return null;
		const variables = await listTemplateVariablesAction(workspaceId, templateId);
		if (variables.ok) return variables.data;
		toast.add({ title: t('templates.preview.failed'), type: 'error' });
		return null;
	}, [canEdit, save, status, t, templateId, workspaceId]);

	// Set here, inside the authorization provider: the breadcrumbs are outside it.
	const breadcrumbLabels = useMemo(
		() => ({ [templateId]: <TemplateName editable={canEdit} name={name} templateId={templateId} workspaceId={workspaceId} /> }),
		[canEdit, name, templateId, workspaceId]
	);

	const renderPreview = useCallback((values: PreviewValues) => previewTemplateAction(workspaceId, templateId, values), [templateId, workspaceId]);

	return (
		// As tall as the screen below the breadcrumb row (`h-12`) and, from `md`, inside the inset panel's margins (`m-2`), so the canvas and the side panel scroll on their own.
		<div className='flex h-[calc(100svh-3rem)] md:h-[calc(100svh-4rem)] flex-col'>
			{/* The breadcrumbs show the name; the heading stays for screen readers. */}
			<h1 className='sr-only'>{name}</h1>
			<BreadcrumbLabels labels={breadcrumbLabels} />
			<PageActions>
				<div className='flex items-center gap-3'>
					<TemplatePreview fileName={name} loadVariables={loadPreviewVariables} render={renderPreview} />
					<VersionHistory templateId={templateId} total={totalVersions} versions={versions} />
					{canEdit ? (
						<>
							<SaveControls onSave={() => void save()} status={status} />
							<PublishButton saveDraft={saveBeforePublish} templateId={templateId} workspaceId={workspaceId} />
						</>
					) : (
						<Badge variant='outline'>{t('templates.editor.readOnly')}</Badge>
					)}
				</div>
			</PageActions>
			<TemplateBrandContext value={brand}>
				<DocumentCanvas components document={document} editable={canEdit} editor={editor} workspaceId={workspaceId} />
			</TemplateBrandContext>
		</div>
	);
}
