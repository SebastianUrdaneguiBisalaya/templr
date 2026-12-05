'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FieldGroup } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { updateWorkspaceAction } from '@/lib/workspaces/actions';
import { type WorkspaceGeneralValues, workspaceGeneralSchema } from '../schemas';

interface GeneralSettingsFormProps {
	readonly name: string;
	readonly slug: string;
	readonly workspaceId: string;
}

/** Renames the workspace or changes its slug. Owners and admins. */
export function GeneralSettingsForm({ name, slug, workspaceId }: GeneralSettingsFormProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => workspaceGeneralSchema(t), [t]);
	const form = useForm<WorkspaceGeneralValues>({ resolver: zodResolver(schema), values: { name, slug } });

	async function onSubmit(values: WorkspaceGeneralValues) {
		const updated = await updateWorkspaceAction(workspaceId, values);
		if (!updated.ok) {
			toast.add({ title: updated.error.code === 'validation_error' ? t('settings.general.invalid') : t('settings.general.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('settings.general.saved'), type: 'success' });
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<div className='grid gap-4 sm:grid-cols-2'>
					<TextField control={form.control} label={t('dashboard.workspace.form.name')} name='name' placeholder={t('dashboard.workspace.form.namePlaceholder')} required />
					<TextField control={form.control} label={t('dashboard.workspace.form.slug')} name='slug' placeholder={t('dashboard.workspace.form.slugPlaceholder')} required />
				</div>
				<div>
					<Button disabled={form.formState.isSubmitting || !form.formState.isDirty} type='submit'>
						{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
						{t('settings.save')}
					</Button>
				</div>
			</FieldGroup>
		</form>
	);
}
