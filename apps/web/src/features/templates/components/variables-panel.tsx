'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { listTemplateVariableUsages, parseEditorDocument, type TemplateVariableUsage } from '@templr/templates/schemas';
import { Badge } from '@templr/ui/components/badge';
import { Button } from '@templr/ui/components/button';
import { FieldGroup } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import type { Editor } from '@tiptap/core';
import { useCurrentEditor, useEditorState } from '@tiptap/react';
import { PlusIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { type CreateVariableValues, createVariableSchema } from '../schemas';

/** Inserts a variable at the cursor, with the fallback its other uses have. */
function insertVariable(editor: Editor, key: string, fallback: string | null) {
	editor.chain().focus().insertContent({ attrs: { fallback, key }, type: 'variable' }).run();
}

/** Sets the fallback of every use of a variable, in one change; an empty fallback renders nothing. */
function setFallback(editor: Editor, key: string, value: string) {
	const fallback = value === '' ? null : value;
	const { doc, tr } = editor.state;
	doc.descendants((node, pos) => {
		if (node.type.name === 'variable' && node.attrs.key === key && node.attrs.fallback !== fallback) tr.setNodeMarkup(pos, undefined, { ...node.attrs, fallback });
	});
	if (tr.docChanged) editor.view.dispatch(tr);
}

interface FallbackInputProps {
	readonly editor: Editor;
	readonly variable: TemplateVariableUsage;
}

/**
 * The fallback of a variable, saved to every use when the input loses focus or
 * on Enter; Escape restores it. Uncontrolled, and remounted when the fallback
 * changes in the document (see its `key`).
 */
function FallbackInput({ editor, variable }: FallbackInputProps) {
	const { t } = useTranslation();
	const saved = variable.fallback ?? '';

	return (
		<Input
			aria-label={t('templates.editor.variables.fallbackLabel', { key: variable.key })}
			className='h-8 text-xs'
			defaultValue={saved}
			onBlur={event => {
				if (event.currentTarget.value !== saved) setFallback(editor, variable.key, event.currentTarget.value);
			}}
			onKeyDown={event => {
				if (event.key === 'Enter') event.currentTarget.blur();
				if (event.key === 'Escape') {
					event.currentTarget.value = saved;
					event.currentTarget.blur();
				}
			}}
			placeholder={t('templates.editor.variables.fallbackPlaceholder')}
		/>
	);
}

interface VariablesPanelProps {
	/** Whether variables can be inserted, created and their fallbacks edited; otherwise they are only listed. */
	readonly editable: boolean;
}

/**
 * The "Variables" tab of the editor's side panel: every variable of the
 * document once, with how many times it is used, updated as the document
 * changes. When editable, clicking a variable inserts it at the cursor, a new
 * one can be created (and inserted), and each fallback applies to every use.
 */
export function VariablesPanel({ editable }: VariablesPanelProps) {
	const { t } = useTranslation();
	const { editor } = useCurrentEditor();
	const variables = useEditorState({
		editor,
		selector: ({ editor: current }) => {
			if (!current) return [];
			const parsed = parseEditorDocument(current.getJSON());
			return parsed.success ? listTemplateVariableUsages(parsed.data) : [];
		},
	});
	// Keys with a variable node; the others are only written in HTML blocks, which have no fallback.
	const nodeKeys = useEditorState({
		editor,
		selector: ({ editor: current }) => {
			const keys: string[] = [];
			current?.state.doc.descendants(node => {
				if (node.type.name === 'variable' && typeof node.attrs.key === 'string') keys.push(node.attrs.key);
			});
			return keys;
		},
	});
	const schema = useMemo(() => createVariableSchema(t), [t]);
	const form = useForm<CreateVariableValues>({ defaultValues: { key: '' }, resolver: zodResolver(schema) });

	function onSubmit({ key }: CreateVariableValues) {
		if (!editor) return;
		const existing = variables?.find(variable => variable.key === key);
		insertVariable(editor, key, existing?.fallback ?? null);
		form.reset();
	}

	return (
		<div className='flex flex-col gap-4'>
			{editable && (
				<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
					<FieldGroup className='gap-2'>
						<TextField control={form.control} label={t('templates.editor.variables.newLabel')} name='key' placeholder={t('templates.editor.variables.newPlaceholder')} />
						<Button size='sm' type='submit' variant='outline'>
							<PlusIcon />
							{t('templates.editor.variables.create')}
						</Button>
					</FieldGroup>
				</form>
			)}
			{!variables || variables.length === 0 ? (
				<p className='text-xs text-muted-foreground'>{t('templates.editor.variables.empty', { example: '{{ name }}' })}</p>
			) : (
				<ul className='flex flex-col gap-3'>
					{variables.map(variable => (
						<li className='flex flex-col gap-1.5' key={variable.key}>
							<div className='flex items-center justify-between gap-2'>
								{editable && editor ? (
									<button
										className='min-w-0 truncate rounded-sm font-mono text-xs transition-colors hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring'
										onClick={() => insertVariable(editor, variable.key, variable.fallback)}
										title={t('templates.editor.variables.insert')}
										type='button'
									>
										{`{{ ${variable.key} }}`}
									</button>
								) : (
									<span className='min-w-0 truncate font-mono text-xs'>{`{{ ${variable.key} }}`}</span>
								)}
								<Badge variant='secondary'>{t('templates.editor.variables.uses', { count: variable.count })}</Badge>
							</div>
							{!nodeKeys?.includes(variable.key) ? (
								<p className='text-xs text-muted-foreground'>{t('templates.editor.variables.htmlOnly')}</p>
							) : editable && editor ? (
								<FallbackInput editor={editor} key={variable.fallback ?? ''} variable={variable} />
							) : (
								variable.fallback !== null && <p className='truncate text-xs text-muted-foreground'>{t('templates.editor.variables.fallback', { value: variable.fallback })}</p>
							)}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
