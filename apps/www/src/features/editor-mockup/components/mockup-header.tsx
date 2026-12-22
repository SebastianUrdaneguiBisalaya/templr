'use client';

import { useTranslation } from '@templr/i18n/react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@templr/ui/components/breadcrumb';
import { Button } from '@templr/ui/components/button';
import { Kbd } from '@templr/ui/components/kbd';
import { EyeIcon, HistoryIcon, RocketIcon } from 'lucide-react';

interface MockupHeaderProps {
	/** Whether the draft has changes, which enables Save. */
	readonly unsaved: boolean;
}

/** The breadcrumb row of the editor, with its actions. */
export function MockupHeader({ unsaved }: MockupHeaderProps) {
	const { t } = useTranslation();

	return (
		<header className='flex h-12 shrink-0 items-center justify-between gap-4 border-b px-4'>
			<Breadcrumb className='min-w-0'>
				<BreadcrumbList>
					<BreadcrumbItem>
						<BreadcrumbLink>{t('dashboard.nav.templates')}</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbItem>
						<BreadcrumbPage>{t('landing.hero.mockup.email.templateName')}</BreadcrumbPage>
					</BreadcrumbItem>
				</BreadcrumbList>
			</Breadcrumb>
			<div className='flex shrink-0 items-center gap-3'>
				<Button size='sm' variant='ghost'>
					<EyeIcon />
					{t('templates.preview.open')}
				</Button>
				<Button size='sm' variant='ghost'>
					<HistoryIcon />
					{t('templates.versions.open', { count: 4 })}
				</Button>
				<Button disabled={!unsaved} size='sm' variant='outline'>
					{t('templates.editor.save')}
					<Kbd>⌘S</Kbd>
				</Button>
				<Button size='sm'>
					<RocketIcon />
					{t('templates.publish.action')}
				</Button>
			</div>
		</header>
	);
}
