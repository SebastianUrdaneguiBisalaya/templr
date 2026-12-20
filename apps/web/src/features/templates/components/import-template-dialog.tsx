'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import type { HtmlImportReport, ImportedTemplate } from '@templr/templates';
import { Alert, AlertDescription, AlertTitle } from '@templr/ui/components/alert';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { Textarea } from '@templr/ui/components/textarea';
import { toast } from '@templr/ui/components/toast';
import { FileUpIcon, TriangleAlertIcon } from 'lucide-react';
import Link from 'next/link';
import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { importTemplateAction } from '@/lib/templates/actions';
import { templatePath } from '../paths';
import { type ImportTemplateValues, importTemplateSchema } from '../schemas';

/** The report entries shown after an import, in order. */
const REPORT_ENTRIES = ['htmlBlocks', 'dropped', 'mediaQueries', 'darkModeRules', 'outlookComments'] as const satisfies readonly (keyof HtmlImportReport)[];

interface ImportTemplateDialogProps {
	/** The active workspace. */
	readonly workspaceId: string;
}

/**
 * "Import HTML" button and its dialog: the HTML of an email, pasted or read
 * from an `.html` file, becomes a new template of editable blocks. The dialog
 * warns that the result may differ before importing, and shows what was
 * simplified after it.
 */
export function ImportTemplateDialog({ workspaceId }: ImportTemplateDialogProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [imported, setImported] = useState<ImportedTemplate | null>(null);
	const fileInput = useRef<HTMLInputElement>(null);
	const schema = useMemo(() => importTemplateSchema(t), [t]);
	const form = useForm<ImportTemplateValues>({ defaultValues: { html: '', name: '' }, resolver: zodResolver(schema) });

	function changeOpen(next: boolean) {
		setOpen(next);
		if (!next) {
			form.reset();
			setImported(null);
		}
	}

	async function readFile(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		// The same file can be chosen again after editing the text.
		event.target.value = '';
		if (!file) return;
		try {
			form.setValue('html', await file.text(), { shouldValidate: true });
			if (form.getValues('name').trim() === '') form.setValue('name', file.name.replace(/\.html?$/i, ''));
		} catch {
			toast.add({ title: t('templates.import.fileFailed'), type: 'error' });
		}
	}

	async function onSubmit({ html, name }: ImportTemplateValues) {
		const result = await importTemplateAction(workspaceId, { html, name });
		if (!result.ok) {
			toast.add({ title: result.error.code === 'quota_exceeded' ? t('billing.quotaExceeded') : t('templates.import.failed'), type: 'error' });
			return;
		}
		setImported(result.data);
	}

	const reported = imported ? REPORT_ENTRIES.filter(entry => imported.report[entry] > 0) : [];

	return (
		<>
			<Button onClick={() => setOpen(true)} variant='outline'>
				<FileUpIcon />
				{t('templates.import.open')}
			</Button>
			<Dialog onOpenChange={changeOpen} open={open}>
				<DialogContent className='sm:max-w-2xl'>
					{imported ? (
						<>
							<DialogHeader>
								<DialogTitle>{t('templates.import.summaryTitle', { name: imported.template.name })}</DialogTitle>
								<DialogDescription>{t('templates.import.summaryDescription')}</DialogDescription>
							</DialogHeader>
							{reported.length === 0 ? (
								<p className='text-sm text-muted-foreground'>{t('templates.import.summaryClean')}</p>
							) : (
								<ul className='list-disc space-y-1 pl-5 text-sm'>
									{reported.map(entry => (
										<li key={entry}>{t(`templates.import.summary.${entry}`, { count: imported.report[entry] })}</li>
									))}
								</ul>
							)}
							<DialogFooter>
								<Button onClick={() => changeOpen(false)} variant='outline'>
									{t('templates.import.close')}
								</Button>
								<Button nativeButton={false} render={<Link href={templatePath(imported.template.id)} />}>
									{t('templates.import.openEditor')}
								</Button>
							</DialogFooter>
						</>
					) : (
						<>
							<DialogHeader>
								<DialogTitle>{t('templates.import.title')}</DialogTitle>
								<DialogDescription>{t('templates.import.description')}</DialogDescription>
							</DialogHeader>
							<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
								<FieldGroup>
									<TextField control={form.control} label={t('templates.form.name')} name='name' placeholder={t('templates.form.namePlaceholder')} required />
									<Controller
										control={form.control}
										name='html'
										render={({ field, fieldState }) => (
											<Field data-invalid={fieldState.invalid}>
												<div className='flex items-center justify-between gap-2'>
													<FieldLabel htmlFor='import-html'>{t('templates.import.html')}</FieldLabel>
													<Button onClick={() => fileInput.current?.click()} size='sm' type='button' variant='ghost'>
														<FileUpIcon />
														{t('templates.import.file')}
													</Button>
												</div>
												<Textarea
													{...field}
													aria-invalid={fieldState.invalid}
													className='h-48 resize-none font-mono text-xs [field-sizing:fixed]'
													id='import-html'
													placeholder={t('templates.import.htmlPlaceholder')}
													spellCheck={false}
												/>
												{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
											</Field>
										)}
									/>
									<input accept='.html,.htm,text/html' className='hidden' onChange={event => void readFile(event)} ref={fileInput} type='file' />
									<Alert>
										<TriangleAlertIcon />
										<AlertTitle>{t('templates.import.warningTitle')}</AlertTitle>
										<AlertDescription>{t('templates.import.warning')}</AlertDescription>
									</Alert>
									<DialogFooter>
										<Button disabled={form.formState.isSubmitting} type='submit'>
											{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
											{t('templates.import.submit')}
										</Button>
									</DialogFooter>
								</FieldGroup>
							</form>
						</>
					)}
				</DialogContent>
			</Dialog>
		</>
	);
}
