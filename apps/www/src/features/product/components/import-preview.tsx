'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { CodeBlock, CodeBlockContent } from '@templr/ui/components/code-block';
import { FileUpIcon } from 'lucide-react';
import { highlight } from '@/lib/highlight';

/** The start of the email being imported. */
const HTML = `<!DOCTYPE html>
<html>
  <body>
    <table width="600">
      <tr><td><h1>Spring sale</h1></td></tr>`;

/** The HTML import dialog of the app: the pasted email, and the file upload. */
export function ImportPreview() {
	const { t } = useTranslation();

	return (
		<div className='flex h-full flex-col gap-3 p-3' inert>
			<div>
				<h4 className='font-medium'>{t('templates.import.title')}</h4>
				<p className='text-xs text-muted-foreground'>{t('templates.import.description')}</p>
			</div>
			<div className='flex items-center justify-between gap-2'>
				<span className='text-xs font-medium'>{t('templates.import.html')}</span>
				<Button size='sm' variant='ghost'>
					<FileUpIcon />
					{t('templates.import.file')}
				</Button>
			</div>
			<CodeBlock className='min-h-28 flex-1 rounded-md bg-muted/30' size='sm'>
				<CodeBlockContent>
					<span>{highlight(HTML, 'html')}</span>
				</CodeBlockContent>
			</CodeBlock>
			<Button className='self-end' size='sm'>
				{t('templates.import.submit')}
			</Button>
		</div>
	);
}
