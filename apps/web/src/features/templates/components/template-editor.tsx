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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HotkeyHint } from '@/features/dashboard/components/hotkey-hint';
import { PageActions } from '@/features/dashboard/components/page-actions';
import { useCan } from '@/features/permissions/schema';
import { previewTemplateAction, updateTemplateAction } from '@/lib/templates/actions';
import { PublishButton } from './publish-button';
import { TemplatePreview } from './template-preview';
import { VersionHistory, type VersionItem } from './version-history';

/** How long to wait after the last change before saving the draft. */
const AUTOSAVE_DELAY_MS = 1500;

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
 * extensions the server validates and renders with. Changes are saved a moment
 * after typing stops, or right away with `⌘S` / `Ctrl+S`. Roles that cannot
 * update templates see it read-only. Its actions sit on the breadcrumb row
 * and the email canvas fills the rest of the page.
 */
export function TemplateEditor({ document, name, templateId, totalVersions, versions, workspaceId }: TemplateEditorProps) {
	const { t } = useTranslation();
	const canEdit = useCan('update', { id: templateId, type: 'template' });
	const [status, setStatus] = useState<SaveStatus>('saved');
	const editorRef = useRef<EmailEditorRef>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const extensions = useMemo(() => createTemplateExtensions(), []);

	/** Saves the draft; resolves to whether it is saved. */
	const save = useCallback(async (): Promise<boolean> => {
		clearTimeout(timer.current);
		const editor = editorRef.current;
		if (!editor) return false;
		const parsed = templateDocumentSchema.safeParse(editor.getJSON());
		if (!parsed.success) {
			setStatus('error');
			toast.add({ title: t('templates.editor.invalid'), type: 'error' });
			return false;
		}
		setStatus('saving');
		const saved = await updateTemplateAction(workspaceId, templateId, { document: parsed.data });
		if (!saved.ok) {
			setStatus('error');
			toast.add({ title: t('templates.editor.saveFailed'), type: 'error' });
			return false;
		}
		setStatus('saved');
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
		setStatus('unsaved');
		clearTimeout(timer.current);
		timer.current = setTimeout(() => void save(), AUTOSAVE_DELAY_MS);
	}

	useHotkeys(
		SAVE_HOTKEY,
		event => {
			event.preventDefault();
			if (canEdit) void save();
		},
		{ ignoreInputs: false, label: t('templates.editor.save') }
	);

	// Warn before leaving with changes that are not saved yet.
	useEffect(() => {
		if (status !== 'unsaved' && status !== 'saving') return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	}, [status]);

	useEffect(() => () => clearTimeout(timer.current), []);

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
			<div className='flex flex-1 flex-col bg-muted/30 p-6'>
				{/* The editor theme styles `.ProseMirror` as the email body; it grows to fill the canvas. */}
				<EmailEditor
					className='mx-auto flex w-full max-w-2xl flex-1 flex-col [&>.ProseMirror]:flex-1 [&>.ProseMirror]:rounded-lg [&>.ProseMirror]:border'
					content={document}
					editable={canEdit}
					extensions={extensions}
					onUpdate={onUpdate}
					placeholder={t('templates.editor.placeholder')}
					ref={editorRef}
				/>
			</div>
		</div>
	);
}
