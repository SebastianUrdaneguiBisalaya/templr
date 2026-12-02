'use client';

import '@react-email/editor/themes/default.css';
import '@react-email/editor/styles/bubble-menu.css';
import '@react-email/editor/styles/slash-command.css';
import { EmailEditor, type EmailEditorRef } from '@react-email/editor';
import type { PreviewValues } from '@templr/api';
import { useTranslation } from '@templr/i18n/react';
import { createTemplateExtensions } from '@templr/templates/extensions';
import { listTemplateVariables, type TemplateDocument, type TemplateVariable, templateDocumentSchema } from '@templr/templates/schemas';
import { Badge } from '@templr/ui/components/badge';
import { Button } from '@templr/ui/components/button';
import { toast } from '@templr/ui/components/toast';
import { useHotkeys } from '@usehotkeys/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { HotkeyHint } from '@/features/dashboard/components/hotkey-hint';
import { PageActions } from '@/features/dashboard/components/page-actions';
import { useUnsavedChanges } from '@/features/dashboard/components/unsaved-changes';
import { useCan } from '@/features/permissions/schema';
import { previewTemplateAction, updateTemplateAction } from '@/lib/templates/actions';
import { PublishButton } from './publish-button';
import { TemplatePreview } from './template-preview';
import { VersionHistory, type VersionItem } from './version-history';

/** The shortcut that saves right away. */
const SAVE_HOTKEY = 'mod+s';

type SaveStatus = 'error' | 'saved' | 'saving' | 'unsaved';

interface TemplateEditorProps {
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
 * Edits a template's draft visually with `@react-email/editor`, using the same
 * extensions the server validates and renders with. Changes are saved only
 * with the Save button or `⌘S` / `Ctrl+S`; until then, leaving the page or
 * reloading it asks first (`useUnsavedChanges`). Roles that cannot
 * update templates see it read-only. Its actions sit on the breadcrumb row
 * and the email canvas fills the rest of the page.
 */
export function TemplateEditor({ document, name, templateId, totalVersions, versions, workspaceId }: TemplateEditorProps) {
	const { t } = useTranslation();
	const canEdit = useCan('update', { id: templateId, type: 'template' });
	const [status, setStatus] = useState<SaveStatus>('saved');
	const editorRef = useRef<EmailEditorRef>(null);
	/** Counts the edits, so a save only marks as saved the content it sent. */
	const edits = useRef(0);
	const extensions = useMemo(() => createTemplateExtensions(), []);

	/** Saves the draft; resolves to whether it is saved. */
	const save = useCallback(async (): Promise<boolean> => {
		const editor = editorRef.current;
		if (!editor) return false;
		const parsed = templateDocumentSchema.safeParse(editor.getJSON());
		if (!parsed.success) {
			setStatus('error');
			toast.add({ title: t('templates.editor.invalid'), type: 'error' });
			return false;
		}
		const sentEdits = edits.current;
		setStatus('saving');
		const saved = await updateTemplateAction(workspaceId, templateId, { document: parsed.data });
		if (!saved.ok) {
			setStatus('error');
			toast.add({ title: t('templates.editor.saveFailed'), type: 'error' });
			return false;
		}
		// Edits made while saving are still unsaved.
		setStatus(edits.current === sentEdits ? 'saved' : 'unsaved');
		return true;
	}, [t, templateId, workspaceId]);

	/** Saves pending changes before publishing; nothing to do when the draft is already saved. */
	const saveBeforePublish = useCallback(() => (status === 'saved' ? Promise.resolve(true) : save()), [save, status]);

	/** Saves pending changes, then lists the variables of the draft; the preview renders the saved draft. */
	const loadPreviewVariables = useCallback(async (): Promise<readonly TemplateVariable[] | null> => {
		if (canEdit && status !== 'saved' && !(await save())) return null;
		const parsed = templateDocumentSchema.safeParse(editorRef.current?.getJSON());
		return parsed.success ? listTemplateVariables(parsed.data) : [];
	}, [canEdit, save, status]);

	const renderPreview = useCallback((values: PreviewValues) => previewTemplateAction(workspaceId, templateId, values), [templateId, workspaceId]);

	function onUpdate() {
		if (!canEdit) return;
		edits.current += 1;
		setStatus('unsaved');
	}

	useHotkeys(
		SAVE_HOTKEY,
		event => {
			event.preventDefault();
			if (canEdit) void save();
		},
		{ ignoreInputs: false, label: t('templates.editor.save') }
	);

	// A failed save keeps the changes unsaved.
	useUnsavedChanges(canEdit && status !== 'saved');

	return (
		<div className='flex flex-1 flex-col'>
			{/* The breadcrumbs show the name; the heading stays for screen readers. */}
			<h1 className='sr-only'>{name}</h1>
			<PageActions>
				<div className='flex items-center gap-3'>
					<TemplatePreview fileName={name} loadVariables={loadPreviewVariables} render={renderPreview} />
					<VersionHistory templateId={templateId} total={totalVersions} versions={versions} />
					{canEdit ? (
						<>
							<span className='text-xs text-muted-foreground' role='status'>
								{t(`templates.editor.status.${status}`)}
							</span>
							<Button disabled={status === 'saved' || status === 'saving'} onClick={() => void save()} size='sm' variant='outline'>
								{t('templates.editor.save')}
								<HotkeyHint combo={SAVE_HOTKEY} />
							</Button>
							<PublishButton saveDraft={saveBeforePublish} templateId={templateId} workspaceId={workspaceId} />
						</>
					) : (
						<Badge variant='outline'>{t('templates.editor.readOnly')}</Badge>
					)}
				</div>
			</PageActions>
			<div className='flex flex-1 flex-col overflow-x-auto bg-muted/30 p-6'>
				{/*
				 * The email card: white in light and dark mode, like most inboxes show it. The editor
				 * theme styles `.ProseMirror` as the email body (and resets its padding), so the card's
				 * padding and corners live on this wrapper; the body only grows to fill it. Its content is
				 * as wide as the rendered email (600px, the React Email container), so lines break like in
				 * the inbox; narrower screens scroll sideways.
				 */}
				<div className='mx-auto flex w-[calc(600px+5rem)] flex-1 flex-col overflow-hidden rounded-xl border bg-white px-10 py-8 shadow-xs'>
					<EmailEditor
						className='flex flex-1 flex-col [&>.ProseMirror]:flex-1'
						content={document}
						editable={canEdit}
						extensions={extensions}
						onUpdate={onUpdate}
						placeholder={t('templates.editor.placeholder')}
						ref={editorRef}
					/>
				</div>
			</div>
		</div>
	);
}
