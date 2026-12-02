'use client';

import { html as htmlLanguage } from '@codemirror/lang-html';
import { useTranslation } from '@templr/i18n/react';
import { htmlBlockBytes, MAX_HTML_BLOCK_BYTES } from '@templr/templates/schemas';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import CodeMirror from '@uiw/react-codemirror';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

/** The CodeMirror extensions: HTML, with CSS inside `<style>` and `style`. */
const EXTENSIONS = [htmlLanguage()];

/** Kilobytes with one decimal, for the size counter. */
const toKilobytes = (bytes: number) => (bytes / 1024).toFixed(1);

interface HtmlEditorDialogProps {
	/** The HTML shown when the dialog opens. */
	readonly html: string;
	readonly onOpenChange: (open: boolean) => void;
	/** Called with the edited HTML; the dialog closes. */
	readonly onSave: (html: string) => void;
	readonly open: boolean;
}

/**
 * Edits the HTML of an HTML block as code, with its size against
 * {@link MAX_HTML_BLOCK_BYTES}; HTML over the limit cannot be applied. The
 * server sanitizes the HTML when the document is saved.
 */
export function HtmlEditorDialog({ html, onOpenChange, onSave, open }: HtmlEditorDialogProps) {
	const { t } = useTranslation();
	const { resolvedTheme } = useTheme();
	const [value, setValue] = useState(html);

	// Starts from the block's HTML each time it opens.
	useEffect(() => {
		if (open) setValue(html);
	}, [html, open]);

	const bytes = htmlBlockBytes(value);
	const tooLarge = bytes > MAX_HTML_BLOCK_BYTES;
	const max = MAX_HTML_BLOCK_BYTES / 1024;

	function save() {
		onOpenChange(false);
		onSave(value);
	}

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent className='sm:max-w-3xl'>
				<DialogHeader>
					<DialogTitle>{t('templates.editor.html.dialogTitle')}</DialogTitle>
					<DialogDescription>{t('templates.editor.html.dialogDescription')}</DialogDescription>
				</DialogHeader>
				<div className='overflow-hidden rounded-md border'>
					<CodeMirror autoFocus extensions={EXTENSIONS} height='50svh' onChange={setValue} theme={resolvedTheme === 'dark' ? 'dark' : 'light'} value={value} />
				</div>
				<p className={tooLarge ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'} role='status'>
					{tooLarge ? t('templates.editor.html.tooLarge', { max }) : t('templates.editor.html.size', { max, size: toKilobytes(bytes) })}
				</p>
				<DialogFooter>
					<Button onClick={() => onOpenChange(false)} variant='outline'>
						{t('templates.editor.html.cancel')}
					</Button>
					<Button disabled={tooLarge} onClick={save}>
						{t('templates.editor.html.save')}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
