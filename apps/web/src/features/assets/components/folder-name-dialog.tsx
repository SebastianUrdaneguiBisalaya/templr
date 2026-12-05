'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { FieldGroup } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { createAssetFolderAction, renameAssetFolderAction } from '@/lib/assets/actions';
import { type FolderNameValues, folderNameFormSchema } from '../schemas';

interface FolderNameDialogProps {
	/** The folder to rename; a new folder when left out. */
	readonly folder?: { readonly id: string; readonly name: string };
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
	readonly workspaceId: string;
}

/** Creates a folder, or renames one; the page refreshes with the change. A name in use shows under the field. */
export function FolderNameDialog({ folder, onOpenChange, open, workspaceId }: FolderNameDialogProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => folderNameFormSchema(t), [t]);
	const initial = { name: folder?.name ?? '' };
	const form = useForm<FolderNameValues>({ defaultValues: initial, resolver: zodResolver(schema) });
	const copy = folder ? 'rename' : 'create';

	async function onSubmit(values: FolderNameValues) {
		const saved = folder ? await renameAssetFolderAction(workspaceId, folder.id, values) : await createAssetFolderAction(workspaceId, values);
		if (!saved.ok) {
			if (saved.error.code === 'conflict') form.setError('name', { message: t('assets.folders.form.nameTaken') });
			else toast.add({ title: t(`assets.folders.${copy}.failed`), type: 'error' });
			return;
		}
		toast.add({ title: t(`assets.folders.${copy}.done`, { name: saved.data.name }), type: 'success' });
		form.reset(folder ? { name: saved.data.name } : initial);
		onOpenChange(false);
	}

	return (
		<Dialog
			onOpenChange={next => {
				if (!next) form.reset(initial);
				onOpenChange(next);
			}}
			open={open}
		>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{t(`assets.folders.${copy}.title`)}</DialogTitle>
					<DialogDescription>{t(`assets.folders.${copy}.description`)}</DialogDescription>
				</DialogHeader>
				<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
					<FieldGroup>
						<TextField control={form.control} label={t('assets.folders.form.name')} name='name' placeholder={t('assets.folders.form.namePlaceholder')} required />
						<DialogFooter>
							<Button disabled={form.formState.isSubmitting} type='submit'>
								{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
								{t(`assets.folders.${copy}.submit`)}
							</Button>
						</DialogFooter>
					</FieldGroup>
				</form>
			</DialogContent>
		</Dialog>
	);
}
