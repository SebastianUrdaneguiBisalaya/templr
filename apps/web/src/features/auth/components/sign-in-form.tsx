'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FieldGroup, FieldSeparator } from '@templr/ui/components/field';
import { toast } from '@templr/ui/components/toast';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage, EMAIL_NOT_VERIFIED } from '../errors';
import { AFTER_SIGN_IN_PATH, AUTH_PATHS, verifyPath } from '../paths';
import { type SignInValues, signInSchema } from '../schemas';
import { GoogleButton } from './google-button';
import { TextField } from './text-field';

/** Sign in with email and password, an emailed code, or Google. */
export function SignInForm() {
	const { t } = useTranslation();
	const router = useRouter();
	const schema = useMemo(() => signInSchema(t), [t]);
	const form = useForm<SignInValues>({ defaultValues: { email: '', password: '' }, resolver: zodResolver(schema) });
	const [sendingCode, setSendingCode] = useState(false);

	async function onSubmit(values: SignInValues) {
		const { error } = await authClient.signIn.email(values);
		if (!error) {
			router.replace(AFTER_SIGN_IN_PATH);
			router.refresh();
			return;
		}
		// Unverified accounts are emailed a new code on sign-in.
		if (error.code === EMAIL_NOT_VERIFIED) {
			toast.add({ title: t('auth.verify.codeSent', { email: values.email }), type: 'info' });
			router.push(verifyPath(values.email, 'email-verification'));
			return;
		}
		toast.add({ title: authErrorMessage(error, t), type: 'error' });
	}

	async function sendSignInCode() {
		if (!(await form.trigger('email'))) return;
		const email = form.getValues('email');
		setSendingCode(true);
		const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
		setSendingCode(false);
		if (error) {
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
			return;
		}
		toast.add({ title: t('auth.verify.codeSent', { email }), type: 'success' });
		router.push(verifyPath(email, 'sign-in'));
	}

	const busy = form.formState.isSubmitting || sendingCode;

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<GoogleButton />
				<FieldSeparator>{t('auth.or')}</FieldSeparator>
				<TextField autoComplete='email' control={form.control} label={t('auth.fields.email')} name='email' placeholder={t('auth.fields.emailPlaceholder')} type='email' />
				<TextField
					autoComplete='current-password'
					control={form.control}
					label={t('auth.fields.password')}
					labelAction={
						<Link className='text-sm text-muted-foreground hover:text-foreground' href={AUTH_PATHS.forgotPassword}>
							{t('auth.signIn.forgotPassword')}
						</Link>
					}
					name='password'
					type='password'
				/>
				<Button className='w-full' disabled={busy} type='submit'>
					{t('auth.signIn.submit')}
				</Button>
				<Button className='w-full' disabled={busy} onClick={sendSignInCode} type='button' variant='ghost'>
					{t('auth.signIn.withCode')}
				</Button>
			</FieldGroup>
		</form>
	);
}
