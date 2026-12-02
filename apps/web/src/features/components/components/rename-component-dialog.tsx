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
import { updateComponentAction } from '@/lib/components/actions';
import { type ComponentNameValues, componentNameFormSchema } from '../schemas';

interface RenameComponentDialogProps {
	readonly componentId: string;
	/** The current name, the field's initial value. */
	readonly name: string;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
	readonly workspaceId: string;
}

/** Renames a component; the page refreshes with the new name. */
export function RenameComponentDialog({ componentId, name, onOpenChange, open, workspaceId }: RenameComponentDialogProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => componentNameFormSchema(t), [t]);
	const form = useForm<ComponentNameValues>({ defaultValues: { name }, resolver: zodResolver(schema) });

	async function onSubmit(values: ComponentNameValues) {
		const renamed = await updateComponentAction(workspaceId, componentId, { name: values.name });
		if (!renamed.ok) {
			toast.add({ title: t('components.rename.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('components.rename.done', { name: renamed.data.name }), type: 'success' });
		form.reset({ name: renamed.data.name });
		onOpenChange(false);
	}

	return (
		<Dialog
			onOpenChange={next => {
				if (!next) form.reset({ name });
				onOpenChange(next);
			}}
			open={open}
		>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{t('components.rename.title')}</DialogTitle>
					<DialogDescription>{t('components.rename.description')}</DialogDescription>
				</DialogHeader>
				<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
					<FieldGroup>
						<TextField control={form.control} label={t('components.form.name')} name='name' placeholder={t('components.form.namePlaceholder')} required />
						<DialogFooter>
							<Button disabled={form.formState.isSubmitting} type='submit'>
								{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
								{t('components.rename.submit')}
							</Button>
						</DialogFooter>
					</FieldGroup>
				</form>
			</DialogContent>
		</Dialog>
	);
}
