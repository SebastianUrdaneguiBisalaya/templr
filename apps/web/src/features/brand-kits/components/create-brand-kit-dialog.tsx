'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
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
import { createBrandKitAction } from '@/lib/brand-kits/actions';
import { brandKitPath } from '../paths';
import { type BrandKitNameValues, brandKitNameFormSchema } from '../schemas';

interface CreateBrandKitDialogProps {
	/** The active workspace. */
	readonly workspaceId: string;
}

/** "New brand kit" button and its dialog: creates a brand kit with the default settings and opens its settings. */
export function CreateBrandKitDialog({ workspaceId }: CreateBrandKitDialogProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const schema = useMemo(() => brandKitNameFormSchema(t), [t]);
	const form = useForm<BrandKitNameValues>({ defaultValues: { name: '' }, resolver: zodResolver(schema) });

	async function onSubmit({ name }: BrandKitNameValues) {
		const created = await createBrandKitAction(workspaceId, { name });
		if (!created.ok) {
			toast.add({ title: t('brandKits.form.createFailed'), type: 'error' });
			return;
		}
		toast.add({ title: t('brandKits.form.created', { name: created.data.name }), type: 'success' });
		form.reset();
		setOpen(false);
		router.push(brandKitPath(created.data.id));
	}

	return (
		<>
			<Button onClick={() => setOpen(true)}>
				<PlusIcon />
				{t('brandKits.create')}
			</Button>
			<Dialog onOpenChange={setOpen} open={open}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{t('brandKits.form.title')}</DialogTitle>
						<DialogDescription>{t('brandKits.form.description')}</DialogDescription>
					</DialogHeader>
					<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
						<FieldGroup>
							<TextField control={form.control} label={t('brandKits.form.name')} name='name' placeholder={t('brandKits.form.namePlaceholder')} required />
							<DialogFooter>
								<Button disabled={form.formState.isSubmitting} type='submit'>
									{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
									{t('brandKits.form.submit')}
								</Button>
							</DialogFooter>
						</FieldGroup>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
