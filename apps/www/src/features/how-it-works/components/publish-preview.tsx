import { Badge } from '@templr/ui/components/badge';
import { getLocale, getT } from '@/lib/i18n';

/** Fake published versions of the mockup's template, newest first. */
const VERSIONS = [
	{ publishedAt: '2026-12-01T15:30:00Z', version: 4 },
	{ publishedAt: '2026-11-24T10:05:00Z', version: 3 },
	{ publishedAt: '2026-11-12T17:45:00Z', version: 2 },
	{ publishedAt: '2026-11-03T09:20:00Z', version: 1 },
] as const;

/** The version history of the editor, as its side sheet lists it. */
export async function PublishPreview() {
	const t = await getT();
	const dates = new Intl.DateTimeFormat(await getLocale(), { dateStyle: 'medium', timeZone: 'UTC' });

	return (
		<div className='flex flex-col gap-3 p-4'>
			<div>
				<p className='font-medium'>{t('templates.versions.title')}</p>
				<p className='text-sm text-muted-foreground'>{t('templates.versions.description')}</p>
			</div>
			<ul className='flex flex-col gap-1'>
				{VERSIONS.map(item => (
					<li key={item.version} className='flex items-center gap-3 rounded-md py-2 text-sm'>
						<Badge variant='secondary'>v{item.version}</Badge>
						<span className='flex-1 truncate'>{t('landing.hero.mockup.templateName')}</span>
						<span className='text-xs text-muted-foreground'>{dates.format(new Date(item.publishedAt))}</span>
					</li>
				))}
			</ul>
		</div>
	);
}
