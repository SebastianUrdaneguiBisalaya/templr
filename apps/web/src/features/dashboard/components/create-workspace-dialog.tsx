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
import { createWorkspaceAction, setActiveWorkspaceAction } from '@/lib/workspaces/actions';
import { type CreateWorkspaceValues, createWorkspaceSchema } from '../schemas';

interface CreateWorkspaceDialogProps {
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
}

/** Creates a workspace owned by the signed-in user and makes it the active one. */
export function CreateWorkspaceDialog({ onOpenChange, open }: CreateWorkspaceDialogProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => createWorkspaceSchema(t), [t]);
	const form = useForm<CreateWorkspaceValues>({ defaultValues: { name: '', slug: '' }, resolver: zodResolver(schema) });

	async function onSubmit({ name, slug }: CreateWorkspaceValues) {
		const created = await createWorkspaceAction({ name, slug: slug === '' ? undefined : slug });
		if (!created.ok) {
			const { code } = created.error;
			toast.add({
				title: code === 'validation_error' ? t('dashboard.workspace.form.invalid') : code === 'quota_exceeded' ? t('billing.quotaExceeded') : t('dashboard.workspace.form.failed'),
				type: 'error',
			});
			return;
		}
		await setActiveWorkspaceAction(created.data.id);
		toast.add({ title: t('dashboard.workspace.form.created', { name: created.data.name }), type: 'success' });
		form.reset();
		onOpenChange(false);
	}

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{t('dashboard.workspace.form.title')}</DialogTitle>
					<DialogDescription>{t('dashboard.workspace.form.description')}</DialogDescription>
				</DialogHeader>
				<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
					<FieldGroup>
						<TextField control={form.control} label={t('dashboard.workspace.form.name')} name='name' placeholder={t('dashboard.workspace.form.namePlaceholder')} required />
						<TextField control={form.control} label={t('dashboard.workspace.form.slug')} name='slug' placeholder={t('dashboard.workspace.form.slugPlaceholder')} />
						<DialogFooter>
							<Button disabled={form.formState.isSubmitting} type='submit'>
								{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
								{t('dashboard.workspace.form.submit')}
							</Button>
						</DialogFooter>
					</FieldGroup>
				</form>
			</DialogContent>
		</Dialog>
	);
}
