'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FieldGroup } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { toast } from '@templr/ui/components/toast';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../errors';
import { AFTER_SIGN_IN_PATH, nextFromLocation, oauthQueryFromLocation } from '../paths';
import { type VerifyValues, verifySchema } from '../schemas';
import { CodeField } from './code-field';

interface VerifyFormProps {
	/** Where the code was sent. */
	readonly email: string;
	/** The name typed on sign-up, given to the account if the code creates it. */
	readonly name?: string | undefined;
}

/** Checks the code emailed to `email` and signs the user in, creating the account on first use. */
export function VerifyForm({ email, name }: VerifyFormProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const schema = useMemo(() => verifySchema(t), [t]);
	const form = useForm<VerifyValues>({ defaultValues: { code: '' }, resolver: zodResolver(schema) });
	const [resending, setResending] = useState(false);

	async function onSubmit({ code }: VerifyValues) {
		const { error } = await authClient.signIn.emailOtp({ email, name, otp: code });
		if (error) {
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
			return;
		}
		// Connecting an MCP client: the auth client follows the redirect that resumes its authorization.
		if (oauthQueryFromLocation()) return;
		router.replace(nextFromLocation() ?? AFTER_SIGN_IN_PATH);
		router.refresh();
	}

	async function resend() {
		setResending(true);
		const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
		setResending(false);
		toast.add(error ? { title: authErrorMessage(error, t), type: 'error' } : { title: t('auth.verify.codeSent', { email }), type: 'success' });
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<CodeField control={form.control} label={t('auth.fields.code')} name='code' />
				<Button className='w-full' disabled={form.formState.isSubmitting} type='submit'>
					{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
					{t('auth.verify.submit')}
				</Button>
				<Button className='w-full' disabled={resending} onClick={resend} type='button' variant='ghost'>
					{resending && <Spinner data-icon='inline-start' />}
					{t('auth.verify.resend')}
				</Button>
			</FieldGroup>
		</form>
	);
}
