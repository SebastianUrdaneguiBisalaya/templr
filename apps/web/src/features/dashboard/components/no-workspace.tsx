'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@templr/ui/components/empty';
import { BuildingIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { CreateWorkspaceDialog } from './create-workspace-dialog';

/** Shown instead of a protected page while the user has no workspace. */
export function NoWorkspace() {
	const { t } = useTranslation();
	const [creating, setCreating] = useState(false);

	return (
		<Empty className='flex-1'>
			<EmptyHeader>
				<EmptyMedia variant='icon'>
					<BuildingIcon />
				</EmptyMedia>
				<EmptyTitle>{t('dashboard.workspace.empty.title')}</EmptyTitle>
				<EmptyDescription>{t('dashboard.workspace.empty.description')}</EmptyDescription>
			</EmptyHeader>
			<EmptyContent>
				<Button onClick={() => setCreating(true)}>
					<PlusIcon />
					{t('dashboard.workspace.create')}
				</Button>
			</EmptyContent>
			<CreateWorkspaceDialog onOpenChange={setCreating} open={creating} />
		</Empty>
	);
}
