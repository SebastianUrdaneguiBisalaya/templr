'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@templr/ui/components/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { Textarea } from '@templr/ui/components/textarea';
import { toast } from '@templr/ui/components/toast';
import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { updateAssetAction } from '@/lib/assets/actions';
import { type AssetDetailsValues, assetDetailsFormSchema } from '../schemas';

interface AssetDetailsDialogProps {
	readonly assetId: string;
	/** The current description, the field's initial value. */
	readonly description: string | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
	readonly workspaceId: string;
}

/** Describes an image (its alt text); an empty description clears it. */
export function AssetDetailsDialog({ assetId, description, onOpenChange, open, workspaceId }: AssetDetailsDialogProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => assetDetailsFormSchema(t), [t]);
	const initial = { description: description ?? '' };
	const form = useForm<AssetDetailsValues>({ defaultValues: initial, resolver: zodResolver(schema) });

	async function onSubmit(values: AssetDetailsValues) {
		const saved = await updateAssetAction(workspaceId, assetId, { description: values.description });
		if (!saved.ok) {
			toast.add({ title: t('assets.details.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('assets.details.done'), type: 'success' });
		form.reset({ description: saved.data.description ?? '' });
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
					<DialogTitle>{t('assets.details.title')}</DialogTitle>
					<DialogDescription>{t('assets.details.description')}</DialogDescription>
				</DialogHeader>
				<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
					<FieldGroup>
						<Controller
							control={form.control}
							name='description'
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor='description'>{t('assets.details.label')}</FieldLabel>
									<Textarea {...field} aria-invalid={fieldState.invalid} id='description' placeholder={t('assets.details.placeholder')} rows={3} />
									{fieldState.invalid && <FieldError errors={[fieldState.error]} />}
								</Field>
							)}
						/>
						<DialogFooter>
							<Button disabled={form.formState.isSubmitting} type='submit'>
								{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
								{t('assets.details.submit')}
							</Button>
						</DialogFooter>
					</FieldGroup>
				</form>
			</DialogContent>
		</Dialog>
	);
}
