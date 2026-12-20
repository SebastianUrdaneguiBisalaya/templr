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
import { createTemplateAction } from '@/lib/templates/actions';
import { templatePath } from '../paths';
import { type CreateTemplateValues, createTemplateSchema } from '../schemas';

interface CreateTemplateDialogProps {
	/** The active workspace. */
	readonly workspaceId: string;
}

/** "New template" button and its dialog: creates a template with a blank document and opens its editor. */
export function CreateTemplateDialog({ workspaceId }: CreateTemplateDialogProps) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const router = useRouter();
	const schema = useMemo(() => createTemplateSchema(t), [t]);
	const form = useForm<CreateTemplateValues>({ defaultValues: { name: '' }, resolver: zodResolver(schema) });

	async function onSubmit({ name }: CreateTemplateValues) {
		const created = await createTemplateAction(workspaceId, { document: BLANK_TEMPLATE_DOCUMENT, name });
		if (!created.ok) {
			toast.add({ title: created.error.code === 'quota_exceeded' ? t('billing.quotaExceeded') : t('templates.form.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('templates.form.created', { name: created.data.name }), type: 'success' });
		form.reset();
		setOpen(false);
		router.push(templatePath(created.data.id));
	}

	return (
		<>
			<Button onClick={() => setOpen(true)}>
				<PlusIcon />
				{t('templates.create')}
			</Button>
			<Dialog onOpenChange={setOpen} open={open}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{t('templates.form.title')}</DialogTitle>
						<DialogDescription>{t('templates.form.description')}</DialogDescription>
					</DialogHeader>
					<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
						<FieldGroup>
							<TextField control={form.control} label={t('templates.form.name')} name='name' placeholder={t('templates.form.namePlaceholder')} required />
							<DialogFooter>
								<Button disabled={form.formState.isSubmitting} type='submit'>
									{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
									{t('templates.form.submit')}
								</Button>
							</DialogFooter>
						</FieldGroup>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
