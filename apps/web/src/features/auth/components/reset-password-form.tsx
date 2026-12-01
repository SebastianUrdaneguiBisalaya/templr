'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FieldGroup } from '@templr/ui/components/field';
import { toast } from '@templr/ui/components/toast';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../errors';
import { AUTH_PATHS } from '../paths';
import { type ResetPasswordValues, resetPasswordSchema } from '../schemas';
import { CodeField } from './code-field';
import { TextField } from './text-field';

interface ResetPasswordFormProps {
	/** Where the reset code was sent. */
	readonly email: string;
}

/** Sets a new password with the code emailed to `email`. */
export function ResetPasswordForm({ email }: ResetPasswordFormProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const schema = useMemo(() => resetPasswordSchema(t), [t]);
	const form = useForm<ResetPasswordValues>({ defaultValues: { code: '', confirmPassword: '', password: '' }, resolver: zodResolver(schema) });
	const [resending, setResending] = useState(false);

	async function onSubmit({ code, password }: ResetPasswordValues) {
		const { error } = await authClient.emailOtp.resetPassword({ email, otp: code, password });
		if (error) {
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
			return;
		}
		toast.add({ title: t('auth.resetPassword.success'), type: 'success' });
		router.push(AUTH_PATHS.signIn);
	}

	async function resend() {
		setResending(true);
		const { error } = await authClient.emailOtp.requestPasswordReset({ email });
		setResending(false);
		toast.add(error ? { title: authErrorMessage(error, t), type: 'error' } : { title: t('auth.verify.codeSent', { email }), type: 'success' });
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<CodeField control={form.control} label={t('auth.fields.code')} name='code' />
				<TextField autoComplete='new-password' control={form.control} label={t('auth.fields.newPassword')} name='password' type='password' />
				<TextField autoComplete='new-password' control={form.control} label={t('auth.fields.confirmPassword')} name='confirmPassword' type='password' />
				<Button className='w-full' disabled={form.formState.isSubmitting} type='submit'>
					{t('auth.resetPassword.submit')}
				</Button>
				<Button className='w-full' disabled={resending} onClick={resend} type='button' variant='ghost'>
					{t('auth.verify.resend')}
				</Button>
			</FieldGroup>
		</form>
	);
}
