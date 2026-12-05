'use client';

import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FolderPlusIcon } from 'lucide-react';
import { useState } from 'react';
import { FolderNameDialog } from './folder-name-dialog';

/** The "New folder" button of the gallery and its dialog. */
export function NewFolderButton({ workspaceId }: { readonly workspaceId: string }) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);

	return (
		<>
			<Button onClick={() => setOpen(true)} variant='outline'>
				<FolderPlusIcon />
				{t('assets.folders.create.action')}
			</Button>
			<FolderNameDialog onOpenChange={setOpen} open={open} workspaceId={workspaceId} />
		</>
	);
}
