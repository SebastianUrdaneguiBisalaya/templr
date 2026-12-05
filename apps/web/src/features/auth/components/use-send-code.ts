'use client';

import { useTranslation } from '@templr/i18n/react';
import { toast } from '@templr/ui/components/toast';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../errors';
import { nextFromLocation, oauthQueryFromLocation, verifyPath } from '../paths';

/**
 * Emails a sign-in code and opens the verify page. Accounts created with Google
 * are rejected by the server and get a toast instead.
 *
 * @returns A function taking the email and, on sign-up, the account name.
 */
export function useSendCode() {
	const { t } = useTranslation();
	const router = useRouter();

	return async function sendCode(email: string, name?: string): Promise<void> {
		const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
		if (error) {
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
			return;
		}
		toast.add({ title: t('auth.verify.codeSent', { email }), type: 'success' });
		router.push(verifyPath(email, name, nextFromLocation(), oauthQueryFromLocation()));
	};
}
