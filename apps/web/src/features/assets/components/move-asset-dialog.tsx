'use client';

import type { AssetFolder } from '@templr/assets';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Field, FieldGroup, FieldLabel } from '@templr/ui/components/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@templr/ui/components/select';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useEffect, useState, useTransition } from 'react';
import { listAssetFoldersAction, updateAssetAction } from '@/lib/assets/actions';

/** The value of the "No folder" choice; folder ids are UUIDs, so it cannot clash. */
const ROOT = 'root';

interface MoveAssetDialogProps {
	readonly assetId: string;
	/** The image's folder; `null` at the root. */
	readonly folderId: string | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
	readonly workspaceId: string;
}

/** Moves an image to another folder, or to the root; the folders load when the dialog opens. */
export function MoveAssetDialog({ assetId, folderId, onOpenChange, open, workspaceId }: MoveAssetDialogProps) {
	const { t } = useTranslation();
	const [folders, setFolders] = useState<readonly AssetFolder[] | null>(null);
	const [target, setTarget] = useState(folderId ?? ROOT);
	const [pending, startTransition] = useTransition();

	useEffect(() => {
		if (!open) return;
		setTarget(folderId ?? ROOT);
		let current = true;
		void listAssetFoldersAction(workspaceId).then(listed => {
			if (!current) return;
			if (listed.ok) setFolders(listed.data);
			else toast.add({ title: t('assets.move.loadFailed'), type: 'error' });
		});
		return () => {
			current = false;
		};
	}, [folderId, open, t, workspaceId]);

	const items = [{ label: t('assets.move.root'), value: ROOT }, ...(folders ?? []).map(folder => ({ label: folder.name, value: folder.id }))];

	function move() {
		startTransition(async () => {
			const moved = await updateAssetAction(workspaceId, assetId, { folderId: target === ROOT ? null : target });
			if (!moved.ok) {
				toast.add({ title: t('assets.move.failed'), type: 'error' });
				return;
			}
			toast.add({ title: t('assets.move.done'), type: 'success' });
			onOpenChange(false);
		});
	}

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{t('assets.move.title')}</DialogTitle>
					<DialogDescription>{t('assets.move.description')}</DialogDescription>
				</DialogHeader>
				<FieldGroup>
					<Field>
						<FieldLabel>{t('assets.move.label')}</FieldLabel>
						<Select
							disabled={folders === null}
							items={items}
							onValueChange={value => {
								if (typeof value === 'string') setTarget(value);
							}}
							value={target}
						>
							<SelectTrigger aria-label={t('assets.move.label')} className='w-full'>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{items.map(item => (
									<SelectItem key={item.value} value={item.value}>
										{item.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</Field>
					<DialogFooter>
						<Button disabled={pending || folders === null || target === (folderId ?? ROOT)} onClick={move}>
							{pending && <Spinner data-icon='inline-start' />}
							{t('assets.move.submit')}
						</Button>
					</DialogFooter>
				</FieldGroup>
			</DialogContent>
		</Dialog>
	);
}
