'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@templr/i18n/react';
import { Button } from '@templr/ui/components/button';
import { FieldGroup, FieldSeparator } from '@templr/ui/components/field';
import { Spinner } from '@templr/ui/components/spinner';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { TextField } from '@/features/forms/text-field';
import type { LegalUrls } from '@/features/legal/urls';
import { type SignUpValues, signUpSchema } from '../schemas';
import { GoogleButton } from './google-button';
import { LegalNotice } from './legal-notice';
import { useSendCode } from './use-send-code';

/** Create an account with an emailed code (the account exists once the code is verified) or with Google. */
export function SignUpForm({ googleSignIn, legalUrls }: { readonly googleSignIn: boolean; readonly legalUrls: LegalUrls }) {
	const { t } = useTranslation();
	const sendCode = useSendCode();
	const schema = useMemo(() => signUpSchema(t), [t]);
	const form = useForm<SignUpValues>({ defaultValues: { email: '', name: '' }, resolver: zodResolver(schema) });

	return (
		<form noValidate onSubmit={form.handleSubmit(({ email, name }) => sendCode(email, name))}>
			<FieldGroup>
				{googleSignIn && (
					<>
						<GoogleButton />
						<FieldSeparator>{t('auth.or')}</FieldSeparator>
					</>
				)}
				<TextField autoComplete='name' control={form.control} label={t('auth.fields.name')} name='name' placeholder={t('auth.fields.namePlaceholder')} />
				<TextField autoComplete='email' control={form.control} label={t('auth.fields.email')} name='email' placeholder={t('auth.fields.emailPlaceholder')} type='email' />
				<Button className='w-full' disabled={form.formState.isSubmitting} type='submit'>
					{form.formState.isSubmitting && <Spinner data-icon='inline-start' />}
					{t('auth.sendCode')}
				</Button>
				<LegalNotice page='signUp' urls={legalUrls} />
			</FieldGroup>
		</form>
	);
}
