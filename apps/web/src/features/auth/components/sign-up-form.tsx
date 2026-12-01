'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FieldGroup, FieldSeparator } from '@templr/ui/components/field';
import { toast } from '@templr/ui/components/toast';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../errors';
import { verifyPath } from '../paths';
import { type SignUpValues, signUpSchema } from '../schemas';
import { GoogleButton } from './google-button';
import { TextField } from './text-field';

/** Create an account with email and password; the email is then verified with a code. */
export function SignUpForm() {
	const { t } = useTranslation();
	const router = useRouter();
	const schema = useMemo(() => signUpSchema(t), [t]);
	const form = useForm<SignUpValues>({ defaultValues: { confirmPassword: '', email: '', name: '', password: '' }, resolver: zodResolver(schema) });

	async function onSubmit({ email, name, password }: SignUpValues) {
		const { error } = await authClient.signUp.email({ email, name, password });
		if (error) {
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
			return;
		}
		toast.add({ title: t('auth.verify.codeSent', { email }), type: 'success' });
		router.push(verifyPath(email, 'email-verification'));
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<GoogleButton />
				<FieldSeparator>{t('auth.or')}</FieldSeparator>
				<TextField autoComplete='name' control={form.control} label={t('auth.fields.name')} name='name' placeholder={t('auth.fields.namePlaceholder')} />
				<TextField autoComplete='email' control={form.control} label={t('auth.fields.email')} name='email' placeholder={t('auth.fields.emailPlaceholder')} type='email' />
				<TextField autoComplete='new-password' control={form.control} label={t('auth.fields.password')} name='password' type='password' />
				<TextField autoComplete='new-password' control={form.control} label={t('auth.fields.confirmPassword')} name='confirmPassword' type='password' />
				<Button className='w-full' disabled={form.formState.isSubmitting} type='submit'>
					{t('auth.signUp.submit')}
				</Button>
			</FieldGroup>
		</form>
	);
}
