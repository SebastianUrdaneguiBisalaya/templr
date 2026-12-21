'use client';

import { useLocale, useTranslation } from '@templr/i18n/react';
import { Badge } from '@templr/ui/components/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@templr/ui/components/table';

/** Sample keys of a workspace. `expiresAt` is `null` for a key that never expires. */
const KEYS = [
	{ expiresAt: new Date(Date.UTC(2027, 2, 4)), name: 'production', scope: 'read' },
	{ expiresAt: null, name: 'staging', scope: 'write' },
	{ expiresAt: new Date(Date.UTC(2027, 5, 18)), name: 'ci', scope: 'read' },
] as const;

/** The colors of each scope, the tones of the scope badges of the app. */
const SCOPE_CLASSES = {
	read: 'border-sky-300 bg-sky-50 text-sky-800',
	write: 'border-violet-300 bg-violet-50 text-violet-800',
} as const;

/** The API keys table of a workspace. The app shows the start of each key, never the whole key. */
export function ApiKeysPreview() {
	const { t } = useTranslation();
	const dates = new Intl.DateTimeFormat(useLocale(), { dateStyle: 'medium', timeZone: 'UTC' });

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>{t('apiKeys.columns.name')}</TableHead>
					<TableHead>{t('apiKeys.columns.scope')}</TableHead>
					<TableHead>{t('apiKeys.columns.expires')}</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{KEYS.map(key => (
					<TableRow key={key.name}>
						<TableCell>
							<p className='font-medium'>{t(`landing.developers.keys.${key.name}`)}</p>
							<p className='font-mono text-xs text-muted-foreground'>templr…</p>
						</TableCell>
						<TableCell>
							<Badge className={SCOPE_CLASSES[key.scope]} variant='outline'>
								{t(`apiKeys.scope.${key.scope}`)}
							</Badge>
						</TableCell>
						<TableCell className='text-muted-foreground'>{key.expiresAt === null ? t('apiKeys.never') : dates.format(key.expiresAt)}</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}
