'use client';

import { useTranslation } from '@templr/i18n/react';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@templr/ui/components/alert-dialog';
import { Button } from '@templr/ui/components/button';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { RocketIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { publishTemplateAction } from '@/lib/templates/actions';

interface PublishButtonProps {
	/** Saves pending changes first; resolves to whether the draft is saved. */
	readonly saveDraft: () => Promise<boolean>;
	readonly templateId: string;
	readonly workspaceId: string;
}

/** Publishes the draft as the template's next version, after a confirmation; pending changes are saved first. */
export function PublishButton({ saveDraft, templateId, workspaceId }: PublishButtonProps) {
	const { t } = useTranslation();
	const [confirming, setConfirming] = useState(false);
	const [pending, startTransition] = useTransition();

	function publish() {
		startTransition(async () => {
			if (!(await saveDraft())) return;
			const published = await publishTemplateAction(workspaceId, templateId);
			if (!published.ok) {
				toast.add({ title: t('templates.publish.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('templates.publish.done', { version: published.data.version }), type: 'success' });
			setConfirming(false);
		});
	}

	return (
		<>
			<Button onClick={() => setConfirming(true)} size='sm'>
				<RocketIcon />
				{t('templates.publish.action')}
			</Button>
			<AlertDialog onOpenChange={setConfirming} open={confirming}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('templates.publish.title')}</AlertDialogTitle>
						<AlertDialogDescription>{t('templates.publish.description')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={pending}>{t('templates.publish.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={pending} onClick={publish}>
							{pending && <Spinner data-icon='inline-start' />}
							{t('templates.publish.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
