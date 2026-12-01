'use client';

import { useLocale, useTranslation } from '@templr/i18n/react';
import { Badge } from '@templr/ui/components/badge';
import { Button } from '@templr/ui/components/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@templr/ui/components/sheet';
import { HistoryIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { versionPath } from '../paths';

/** A published version as the history lists it. */
export interface VersionItem {
	/** The template name when it was published. */
	readonly name: string;
	readonly publishedAt: Date;
	readonly version: number;
}

interface VersionHistoryProps {
	readonly templateId: string;
	/** Every published version, across all pages. */
	readonly total: number;
	/** The latest versions, newest first. */
	readonly versions: readonly VersionItem[];
}

/** "Versions" button and its side panel: the template's published versions, newest first, each opening its page. */
export function VersionHistory({ templateId, total, versions }: VersionHistoryProps) {
	const { t } = useTranslation();
	const locale = useLocale();
	const [open, setOpen] = useState(false);
	const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

	return (
		<>
			<Button onClick={() => setOpen(true)} size='sm' variant='ghost'>
				<HistoryIcon />
				{t('templates.versions.open', { count: total })}
			</Button>
			<Sheet onOpenChange={setOpen} open={open}>
				<SheetContent>
					<SheetHeader>
						<SheetTitle>{t('templates.versions.title')}</SheetTitle>
						<SheetDescription>{total === 0 ? t('templates.versions.none') : t('templates.versions.description')}</SheetDescription>
					</SheetHeader>
					<ul className='flex flex-col gap-1 overflow-auto px-4 pb-4'>
						{versions.map(item => (
							<li key={item.version}>
								<Link className='flex items-center gap-3 rounded-md p-2 text-sm hover:bg-muted' href={versionPath(templateId, item.version)} onClick={() => setOpen(false)}>
									<Badge variant='secondary'>v{item.version}</Badge>
									<span className='flex-1 truncate'>{item.name}</span>
									<span className='text-xs text-muted-foreground'>{dates.format(item.publishedAt)}</span>
								</Link>
							</li>
						))}
					</ul>
					{total > versions.length && <p className='px-4 pb-4 text-xs text-muted-foreground'>{t('templates.versions.latestOnly', { shown: versions.length, total })}</p>}
				</SheetContent>
			</Sheet>
		</>
	);
}
