'use client';

import type { ActionResult, PreviewValues } from '@templr/api';
import { useTranslation } from '@templr/i18n/react';
import type { RenderedTemplate } from '@templr/templates';
import type { TemplateVariable } from '@templr/templates/schemas';
import { Button } from '@templr/ui/components/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@templr/ui/components/sheet';
import { Spinner } from '@templr/ui/components/spinner';
import { DownloadIcon, EyeIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** How long to wait after the last keystroke in a variable before rendering again. */
const RENDER_DELAY_MS = 400;

/** Characters that file names cannot contain on common systems. */
const UNSAFE_FILE_NAME = /[\\/:*?"<>|]+/g;

interface TemplatePreviewProps {
	/** The download name, without the `.html` extension. */
	readonly fileName: string;
	/** Resolves to the variables to ask for, or `null` when the preview cannot open (e.g. the draft could not be saved). */
	readonly loadVariables: () => Promise<readonly TemplateVariable[] | null>;
	/** Renders the template on the server with the given values. */
	readonly render: (values: PreviewValues) => Promise<ActionResult<RenderedTemplate>>;
}

type PreviewState = { readonly status: 'error' } | { readonly status: 'loading' } | { readonly html: string; readonly status: 'ready' };

/**
 * "Preview" button and its side panel: the template rendered on the server, as
 * email clients get it, with an input per variable. The preview renders again
 * as values change, and the rendered HTML can be downloaded.
 */
export function TemplatePreview({ fileName, loadVariables, render }: TemplatePreviewProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const [opening, setOpening] = useState(false);
	const [variables, setVariables] = useState<readonly TemplateVariable[]>([]);
	const [values, setValues] = useState<Readonly<Record<string, string>>>({});
	const [preview, setPreview] = useState<PreviewState>({ status: 'loading' });
	// Only the latest render may update the preview.
	const request = useRef(0);

	async function openPreview() {
		setOpening(true);
		const loaded = await loadVariables();
		setOpening(false);
		if (loaded === null) return;
		setVariables(loaded);
		setValues({});
		setPreview({ status: 'loading' });
		setOpen(true);
	}

	useEffect(() => {
		if (!open) return;
		const id = ++request.current;
		// Empty inputs fall back to the variable's fallback, like a missing value in the API.
		const filled = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''));
		const timer = setTimeout(
			async () => {
				const rendered = await render(filled);
				if (id !== request.current) return;
				setPreview(rendered.ok ? { html: rendered.data.html, status: 'ready' } : { status: 'error' });
			},
			Object.keys(values).length === 0 ? 0 : RENDER_DELAY_MS
		);
		return () => clearTimeout(timer);
	}, [open, render, values]);

	function download() {
		if (preview.status !== 'ready') return;
		const url = URL.createObjectURL(new Blob([preview.html], { type: 'text/html;charset=utf-8' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = `${fileName.replace(UNSAFE_FILE_NAME, '-').trim() || 'template'}.html`;
		link.click();
		URL.revokeObjectURL(url);
	}

	return (
		<>
			<Button disabled={opening} onClick={() => void openPreview()} size='sm' variant='ghost'>
				{opening ? <Spinner /> : <EyeIcon />}
				{t('templates.preview.open')}
			</Button>
			<Sheet onOpenChange={setOpen} open={open}>
				<SheetContent className='w-full data-[side=right]:sm:max-w-3xl'>
					<SheetHeader>
						<SheetTitle>{t('templates.preview.title')}</SheetTitle>
						<SheetDescription>{variables.length === 0 ? t('templates.preview.noVariables') : t('templates.preview.description')}</SheetDescription>
					</SheetHeader>
					{variables.length > 0 && (
						<FieldGroup className='max-h-48 shrink-0 overflow-auto px-4'>
							{variables.map(variable => (
								<Field key={variable.key}>
									<FieldLabel htmlFor={`preview-${variable.key}`}>{variable.key}</FieldLabel>
									<Input
										id={`preview-${variable.key}`}
										onChange={event => setValues(current => ({ ...current, [variable.key]: event.target.value }))}
										placeholder={variable.fallback ?? undefined}
										value={values[variable.key] ?? ''}
									/>
									{variable.fallback === null && <FieldDescription>{t('templates.preview.noFallback')}</FieldDescription>}
								</Field>
							))}
						</FieldGroup>
					)}
					<div className='relative min-h-0 flex-1 px-4'>
						{preview.status === 'error' ? (
							<p className='text-sm text-destructive'>{t('templates.preview.failed')}</p>
						) : preview.status === 'loading' ? (
							<div className='flex h-full items-center justify-center'>
								<Spinner />
							</div>
						) : (
							// No scripts run in the preview: the sandbox has no permissions.
							<iframe className='h-full w-full rounded-md border bg-white' sandbox='' srcDoc={preview.html} title={t('templates.preview.title')} />
						)}
					</div>
					<SheetFooter>
						<Button disabled={preview.status !== 'ready'} onClick={download}>
							<DownloadIcon />
							{t('templates.preview.download')}
						</Button>
					</SheetFooter>
				</SheetContent>
			</Sheet>
		</>
	);
}
