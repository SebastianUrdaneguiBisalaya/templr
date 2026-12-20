'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { BLANK_TEMPLATE_DOCUMENT } from '@templr/templates/schemas';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { FieldGroup } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { PlusIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { createComponentAction } from '@/lib/components/actions';
import { componentPath } from '../paths';
import { type ComponentNameValues, componentNameFormSchema } from '../schemas';

interface CreateComponentDialogProps {
	/** The active workspace. */
	readonly workspaceId: string;
}

/** "New component" button and its dialog: creates a component with a blank document and opens its editor. */
export function CreateComponentDialog({ workspaceId }: CreateComponentDialogProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const router = useRouter();
	const schema = useMemo(() => componentNameFormSchema(t), [t]);
	const form = useForm<ComponentNameValues>({ defaultValues: { name: '' }, resolver: zodResolver(schema) });

	async function onSubmit({ name }: ComponentNameValues) {
		const created = await createComponentAction(workspaceId, { document: BLANK_TEMPLATE_DOCUMENT, name });
		if (!created.ok) {
			toast.add({ title: t('components.form.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('components.form.created', { name: created.data.name }), type: 'success' });
		form.reset();
		setOpen(false);
		router.push(componentPath(created.data.id));
	}

	return (
		<>
			<Button onClick={() => setOpen(true)}>
				<PlusIcon />
				{t('components.create')}
			</Button>
			<Dialog onOpenChange={setOpen} open={open}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{t('components.form.title')}</DialogTitle>
						<DialogDescription>{t('components.form.description')}</DialogDescription>
					</DialogHeader>
					<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
						<FieldGroup>
							<TextField control={form.control} label={t('components.form.name')} name='name' placeholder={t('components.form.namePlaceholder')} required />
							<DialogFooter>
								<Button disabled={form.formState.isSubmitting} type='submit'>
									{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
									{t('components.form.submit')}
								</Button>
							</DialogFooter>
						</FieldGroup>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
