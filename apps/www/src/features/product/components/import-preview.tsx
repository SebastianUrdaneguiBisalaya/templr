'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Textarea } from '@templr/ui/components/textarea';
import { FileUpIcon } from 'lucide-react';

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
		<div className='flex flex-col gap-3 p-3' inert>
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
			<Textarea className='h-28 resize-none font-mono text-xs [field-sizing:fixed]' readOnly value={HTML} />
			<Button className='self-end' size='sm'>
				{t('templates.import.submit')}
			</Button>
		</div>
	);
}
