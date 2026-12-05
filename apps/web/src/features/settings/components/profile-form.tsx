'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { Field, FieldGroup, FieldLabel } from '@templr/ui/components/field';
import { Input } from '@templr/ui/components/input';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import { updateProfileAction } from '@/lib/profile/actions';
import { type ProfileValues, profileSchema } from '../schemas';

interface ProfileFormProps {
	/** The user's email, shown read-only: it never changes. */
	readonly email: string;
	readonly name: string;
}

/** Renames the signed-in user; the email is shown but cannot be changed. */
export function ProfileForm({ email, name }: ProfileFormProps) {
	const { t } = useTranslation();
	const schema = useMemo(() => profileSchema(t), [t]);
	const form = useForm<ProfileValues>({ resolver: zodResolver(schema), values: { name } });

	async function onSubmit(values: ProfileValues) {
		const updated = await updateProfileAction(values);
		if (!updated.ok) {
			toast.add({ title: t('settings.profile.failed'), type: 'error' });
			return;
		}
		toast.add({ title: t('settings.profile.saved'), type: 'success' });
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<div className='grid gap-4 sm:grid-cols-2'>
					<TextField autoComplete='name' control={form.control} label={t('settings.profile.name')} name='name' placeholder={t('settings.profile.namePlaceholder')} required />
					<Field>
						<FieldLabel htmlFor='profile-email'>{t('settings.profile.email')}</FieldLabel>
						<Input disabled id='profile-email' readOnly type='email' value={email} />
					</Field>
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
