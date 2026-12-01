'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FieldGroup } from '@templr/ui/components/field';
import { toast } from '@templr/ui/components/toast';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../errors';
import { resetPasswordPath } from '../paths';
import { type EmailValues, emailSchema } from '../schemas';
import { TextField } from './text-field';

/** Emails a code to reset the password, then opens the reset page. */
export function ForgotPasswordForm() {
	const { t } = useTranslation();
	const router = useRouter();
	const schema = useMemo(() => emailSchema(t), [t]);
	const form = useForm<EmailValues>({ defaultValues: { email: '' }, resolver: zodResolver(schema) });

	async function onSubmit({ email }: EmailValues) {
		const { error } = await authClient.emailOtp.requestPasswordReset({ email });
		if (error) {
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
			return;
		}
		toast.add({ title: t('auth.verify.codeSent', { email }), type: 'success' });
		router.push(resetPasswordPath(email));
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<TextField autoComplete='email' control={form.control} label={t('auth.fields.email')} name='email' placeholder={t('auth.fields.emailPlaceholder')} type='email' />
				<Button className='w-full' disabled={form.formState.isSubmitting} type='submit'>
					{t('auth.forgotPassword.submit')}
				</Button>
			</FieldGroup>
		</form>
	);
}
