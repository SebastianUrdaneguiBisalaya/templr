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
import { AFTER_SIGN_IN_PATH } from '../paths';
import { type OtpPurpose, type VerifyValues, verifySchema } from '../schemas';
import { CodeField } from './code-field';

interface VerifyFormProps {
	/** Where the code was sent. */
	readonly email: string;
	/** Signs in with the code, or verifies the email of a new account (which also signs in). */
	readonly purpose: OtpPurpose;
}

function verify(email: string, otp: string, purpose: OtpPurpose) {
	return purpose === 'sign-in' ? authClient.signIn.emailOtp({ email, otp }) : authClient.emailOtp.verifyEmail({ email, otp });
}

/** Checks the code emailed to `email` and signs the user in. */
export function VerifyForm({ email, purpose }: VerifyFormProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const schema = useMemo(() => verifySchema(t), [t]);
	const form = useForm<VerifyValues>({ defaultValues: { code: '' }, resolver: zodResolver(schema) });
	const [resending, setResending] = useState(false);

	async function onSubmit({ code }: VerifyValues) {
		const { error } = await verify(email, code, purpose);
		if (error) {
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
			return;
		}
		router.replace(AFTER_SIGN_IN_PATH);
		router.refresh();
	}

	async function resend() {
		setResending(true);
		const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: purpose });
		setResending(false);
		toast.add(error ? { title: authErrorMessage(error, t), type: 'error' } : { title: t('auth.verify.codeSent', { email }), type: 'success' });
	}

	return (
		<form noValidate onSubmit={form.handleSubmit(onSubmit)}>
			<FieldGroup>
				<CodeField control={form.control} label={t('auth.fields.code')} name='code' />
				<Button className='w-full' disabled={form.formState.isSubmitting} type='submit'>
					{t('auth.verify.submit')}
				</Button>
				<Button className='w-full' disabled={resending} onClick={resend} type='button' variant='ghost'>
					{t('auth.verify.resend')}
				</Button>
			</FieldGroup>
		</form>
	);
}
